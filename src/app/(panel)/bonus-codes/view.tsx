"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Ticket, Filter, Plus, Trash2 } from "lucide-react";
import { PageHeader } from "@/components/ui/page-header";
import { FilterBar, FilterField, SearchInput, DateInput, SelectInput } from "@/components/ui/filter-bar";
import { Segment } from "@/components/ui/segment";
import { DataTable, type Column } from "@/components/ui/data-table";
import { Badge } from "@/components/ui/badge";
import { FormModal, validateFields, type FieldDef } from "@/components/ui/form-modal";
import { ConfirmDialog } from "@/components/ui/modal";
import { useToast } from "@/components/ui/toast";
import { useFilters } from "@/hooks/use-filters";
import { formatDate } from "@/lib/format";
import type { BonusCodeQuery, BonusCodeResult, BonusCodeRow } from "@/lib/data/bonus-codes";

const DEFAULTS: Record<string, string> = {
  status: "all",
  type: "all",
  from: "",
  to: "",
  q: "",
  page: "1",
  size: "20",
};

const STATUS_TONES: Record<string, "success" | "neutral" | "warning"> = {
  Aktif: "success",
  Pasif: "neutral",
  Tükendi: "warning",
};

const CODE_FIELDS: FieldDef[] = [
  {
    name: "code",
    label: "Kod",
    required: true,
    placeholder: "WELCOME100",
    hint: "Büyük harf, rakam ve tire.",
    validate: (v) => (/^[A-Z0-9-]{4,}$/.test(v) ? null : "En az 4 karakter; büyük harf, rakam ve tire."),
  },
  { name: "bonus_name", label: "Bağlı bonus", required: true, placeholder: "ör. Hoş Geldin Paketi" },
  {
    name: "type",
    label: "Tür",
    type: "select",
    required: true,
    options: ["Tekil", "Çoklu", "Sınırsız"].map((v) => ({ value: v, label: v })),
  },
  {
    name: "max_claims",
    label: "Maks. kullanım",
    type: "number",
    min: 1,
    hint: "Sınırsız türde boş bırakılabilir.",
  },
  { name: "starts_at", label: "Başlangıç", type: "date", required: true },
  { name: "ends_at", label: "Bitiş", type: "date", required: true },
];

export function BonusCodesView({ query, result }: { query: BonusCodeQuery; result: BonusCodeResult }) {
  const { values, set, apply, reset, patch } = useFilters(DEFAULTS);
  const toast = useToast();
  const router = useRouter();

  const [busy, setBusy] = useState(false);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<BonusCodeRow | null>(null);
  const [form, setForm] = useState<Record<string, string>>({});
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [pendingDelete, setPendingDelete] = useState<BonusCodeRow | null>(null);

  const copy = (code: string) => {
    navigator.clipboard?.writeText(code).then(
      () => toast.success(`“${code}” panoya kopyalandı.`),
      () => toast.error("Kopyalama başarısız oldu."),
    );
  };

  const openForm = (row?: BonusCodeRow) => {
    setErrors({});
    if (row) {
      setEditing(row);
      setForm({
        code: row.code,
        bonus_name: row.bonus_name,
        type: row.type,
        max_claims: row.max_claims === null ? "" : String(row.max_claims),
        starts_at: row.starts_at.slice(0, 10),
        ends_at: row.ends_at.slice(0, 10),
      });
    } else {
      setEditing(null);
      setForm({
        code: "",
        bonus_name: "",
        type: "Çoklu",
        max_claims: "100",
        starts_at: new Date().toISOString().slice(0, 10),
        ends_at: "",
      });
    }
    setOpen(true);
  };

  const submit = async () => {
    const errs = validateFields(CODE_FIELDS, form);
    if (form.type !== "Sınırsız" && !form.max_claims.trim()) {
      errs.max_claims = "Bu tür için maks. kullanım zorunludur.";
    }
    if (form.starts_at && form.ends_at && form.ends_at <= form.starts_at) {
      errs.ends_at = "Bitiş tarihi başlangıçtan sonra olmalıdır.";
    }
    setErrors(errs);
    if (Object.keys(errs).length > 0 || busy) return;
    setBusy(true);
    try {
      const res = await fetch("/api/admin/bonus-codes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: editing ? "update" : "create",
          id: editing?.id,
          code: form.code.toUpperCase(),
          bonus_name: form.bonus_name,
          type: form.type,
          max_claims: form.type === "Sınırsız" || !form.max_claims ? null : Number(form.max_claims),
          starts_at: form.starts_at,
          ends_at: form.ends_at,
          active: editing ? editing.status !== "Pasif" : true,
        }),
      });
      const out = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        error?: string;
        message?: string;
      };
      if (!res.ok || out.error) {
        toast.error(out.error ?? "Kaydedilemedi.");
        return;
      }
      toast.success(out.message ?? "Kaydedildi.");
      setOpen(false);
      setEditing(null);
      router.refresh(); // tablo anında güncellenir
    } catch {
      toast.error("Bağlantı hatası, tekrar deneyin.");
    } finally {
      setBusy(false);
    }
  };

  const confirmDelete = async () => {
    if (!pendingDelete || busy) return;
    setBusy(true);
    try {
      const res = await fetch("/api/admin/bonus-codes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "delete", id: pendingDelete.id }),
      });
      const out = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        error?: string;
        message?: string;
      };
      if (!res.ok || out.error) {
        toast.error(out.error ?? "Silinemedi.");
        return;
      }
      toast.success(out.message ?? "Silindi.");
      setPendingDelete(null);
      router.refresh();
    } catch {
      toast.error("Bağlantı hatası, tekrar deneyin.");
    } finally {
      setBusy(false);
    }
  };

  const columns: Column<BonusCodeRow>[] = [
    {
      key: "code",
      header: "Kod",
      render: (r) => (
        <span className="rounded-md bg-sunken px-2 py-1 font-mono text-[13px] tracking-wider text-fg">
          {r.code}
        </span>
      ),
    },
    {
      key: "bonus_name",
      header: "Bağlı bonus",
      render: (r) => <span className="font-medium text-fg">{r.bonus_name}</span>,
    },
    { key: "type", header: "Tür", render: (r) => <Badge>{r.type}</Badge> },
    {
      key: "claims",
      header: "Kullanım",
      render: (r) => (
        <span className="tabular-nums">
          {r.claims.toLocaleString("tr-TR")}
          {r.max_claims !== null && (
            <span className="text-fg-muted"> / {r.max_claims.toLocaleString("tr-TR")}</span>
          )}
        </span>
      ),
      align: "right",
    },
    {
      key: "period",
      header: "Dönem",
      render: (r) => (
        <span className="whitespace-nowrap text-[12.5px] text-fg-secondary">
          {formatDate(r.starts_at)} → {formatDate(r.ends_at)}
        </span>
      ),
    },
    { key: "created_by", header: "Oluşturan", render: (r) => <span className="text-fg-secondary">{r.created_by}</span> },
    {
      key: "status",
      header: "Durum",
      render: (r) => <Badge tone={STATUS_TONES[r.status]}>{r.status}</Badge>,
    },
    {
      key: "actions",
      header: "",
      render: (r) => (
        <span className="flex items-center justify-end gap-1">
          <button
            type="button"
            onClick={() => copy(r.code)}
            className="rounded-md px-2 py-1 text-[12.5px] font-medium text-primary hover:bg-primary-soft"
          >
            Kopyala
          </button>
          <button
            type="button"
            onClick={() => openForm(r)}
            className="rounded-md px-2 py-1 text-[12.5px] font-medium text-fg-muted hover:bg-fill-1"
          >
            Düzenle
          </button>
          <button
            type="button"
            aria-label={`${r.code} sil`}
            onClick={() => setPendingDelete(r)}
            className="rounded-md p-1.5 text-fg-faint transition-colors hover:bg-danger-soft hover:text-danger"
          >
            <Trash2 className="size-3.5" />
          </button>
        </span>
      ),
    },
  ];

  const rows = result.rows;

  return (
    <div className="space-y-4">
      <PageHeader
        icon={Ticket}
        title="Bonus Kodları"
        count={result.total}
        countLabel="kod"
        description="Tekil, çoklu ve sınırsız bonus kodları — kullanım ve dönem takibi."
        action={
          <button
            type="button"
            onClick={() => openForm()}
            className="inline-flex items-center gap-1.5 rounded-md bg-primary px-3 py-1.5 text-[13px] font-medium text-primary-fg transition-colors hover:bg-primary-hover"
          >
            <Plus className="size-3.5" /> Yeni Kod
          </button>
        }
      />

      <div className="max-w-xl">
        <Segment
          value={query.status ?? "all"}
          onChange={(v) => patch({ status: v, page: "1" })}
          options={[
            { value: "all", label: `Tümü (${result.counts.all})` },
            { value: "Aktif", label: `Aktif (${result.counts.active})` },
            { value: "Tükendi", label: `Tükendi (${result.counts.exhausted})` },
            { value: "Pasif", label: `Pasif (${result.counts.passive})` },
          ]}
        />
      </div>

      <form onSubmit={(e) => { e.preventDefault(); apply(); }}>
        <FilterBar onReset={reset}>
          <FilterField label="Tür" className="w-full sm:w-44">
            <SelectInput
              value={values.type}
              onChange={(v) => set("type", v)}
              options={[
                { value: "all", label: "Tüm türler" },
                { value: "Tekil", label: "Tekil" },
                { value: "Çoklu", label: "Çoklu" },
                { value: "Sınırsız", label: "Sınırsız" },
              ]}
            />
          </FilterField>
          <FilterField label="Başlangıç" className="w-full sm:w-40">
            <DateInput value={values.from} onChange={(v) => set("from", v)} />
          </FilterField>
          <FilterField label="Bitiş" className="w-full sm:w-40">
            <DateInput value={values.to} onChange={(v) => set("to", v)} />
          </FilterField>
          <FilterField label="Ara" className="w-full sm:flex-1">
            <SearchInput value={values.q} onChange={(v) => set("q", v)} placeholder="Kod, bonus, oluşturan…" />
          </FilterField>
          <FilterField label=" " className="self-end">
            <button
              type="submit"
              className="inline-flex h-10 items-center gap-1.5 rounded-lg bg-primary px-4 text-sm font-medium text-primary-fg transition-colors hover:bg-primary-hover"
            >
              <Filter className="size-4" /> Filtrele
            </button>
          </FilterField>
        </FilterBar>
      </form>

      <DataTable
        columns={columns}
        rows={rows}
        rowKey={(r) => r.id}
        emptyTitle="Bonus kodu bulunamadı"
        emptyHint="Seçili filtrelerle eşleşen kod yok."
        pagination={{
          page: query.page,
          pageSize: query.pageSize,
          total: result.total,
          onPageChange: (p) => patch({ page: String(p) }),
          onPageSizeChange: (n) => patch({ size: String(n), page: "1" }),
        }}
      />

      <FormModal
        open={open}
        title={editing ? "Kodu Düzenle" : "Yeni Bonus Kodu"}
        description={
          editing ? `“${editing.code}” kodunu güncelleyin.` : "Oyuncuların girebileceği yeni bir kod oluşturun."
        }
        fields={CODE_FIELDS}
        values={form}
        errors={errors}
        onChange={(name, value) => {
          setForm((prev) => ({ ...prev, [name]: value }));
          setErrors((prev) => {
            if (!prev[name]) return prev;
            const next = { ...prev };
            delete next[name];
            return next;
          });
        }}
        onClose={() => {
          setOpen(false);
          setEditing(null);
        }}
        onSubmit={submit}
        submitLabel={editing ? "Kaydet" : "Kodu Oluştur"}
      />

      <ConfirmDialog
        open={pendingDelete !== null}
        title="Bonus Kodunu Sil"
        message={
          pendingDelete ? (
            <>
              <b>{pendingDelete.code}</b> kodu geçersiz kılınacak ve {pendingDelete.claims.toLocaleString("tr-TR")}{" "}
              kullanım iptal edilecek. Bu işlem geri alınamaz.
            </>
          ) : null
        }
        confirmLabel="Sil"
        onConfirm={confirmDelete}
        onCancel={() => setPendingDelete(null)}
      />
    </div>
  );
}
