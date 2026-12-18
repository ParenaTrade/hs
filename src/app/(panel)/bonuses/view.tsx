"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { BadgePercent, Filter, Plus, Trash2 } from "lucide-react";
import { PageHeader } from "@/components/ui/page-header";
import { FilterBar, FilterField, SearchInput, DateInput, SelectInput } from "@/components/ui/filter-bar";
import { Segment } from "@/components/ui/segment";
import { DataTable, type Column } from "@/components/ui/data-table";
import { Badge } from "@/components/ui/badge";
import { FormModal, validateFields, type FieldDef } from "@/components/ui/form-modal";
import { ConfirmDialog } from "@/components/ui/modal";
import { useToast } from "@/components/ui/toast";
import { useFilters } from "@/hooks/use-filters";
import { formatDate, formatTRY } from "@/lib/format";
import type { BonusQuery, BonusResult, BonusRow } from "@/lib/data/bonuses";

const DEFAULTS: Record<string, string> = {
  status: "all",
  type: "all",
  from: "",
  to: "",
  q: "",
  page: "1",
  size: "20",
};

const STATUS_TONES: Record<string, "success" | "neutral" | "info"> = {
  Aktif: "success",
  Pasif: "neutral",
  Zamanlanmış: "info",
};

const BONUS_FIELDS: FieldDef[] = [
  { name: "name", label: "Bonus adı", required: true, placeholder: "ör. %100 İlk Yatırım Bonusu" },
  {
    name: "type",
    label: "Tip",
    type: "select",
    required: true,
    // Listeyi veri katmanı ile aynı tut (promotions.type enum etiketleri)
    options: ["Hoş Geldin", "Yatırım", "Yüzde", "Kayıp", "Manuel", "Deneme"].map((v) => ({
      value: v,
      label: v,
    })),
  },
  { name: "value", label: "Bonus oranı (%)", type: "number", required: true, min: 1, max: 100 },
  { name: "max_amount", label: "Max bonus (₺)", type: "number", required: true, min: 0 },
  { name: "min_deposit", label: "Min yatırım (₺)", type: "number", required: true, min: 0 },
  { name: "wagering", label: "Çevrim (x)", type: "number", required: true, min: 1, max: 100 },
  { name: "starts_at", label: "Başlangıç", type: "date", required: true },
  { name: "ends_at", label: "Bitiş", type: "date", required: true },
];

const EMPTY_BONUS: Record<string, string> = {
  name: "",
  type: "",
  value: "",
  max_amount: "",
  min_deposit: "",
  wagering: "10",
  starts_at: "",
  ends_at: "",
};

export function BonusesView({ query, result }: { query: BonusQuery; result: BonusResult }) {
  const { values, set, apply, reset, patch } = useFilters(DEFAULTS);
  const toast = useToast();
  const router = useRouter();
  const [createOpen, setCreateOpen] = useState(false);
  const [editing, setEditing] = useState<BonusRow | null>(null);
  const [form, setForm] = useState<Record<string, string>>(EMPTY_BONUS);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [pendingDelete, setPendingDelete] = useState<BonusRow | null>(null);

  /** Ortak istek gönderici — hata mesajını toast'a basar. */
  const post = async (payload: Record<string, unknown>, okMessage: string) => {
    if (busy) return false;
    setBusy(true);
    try {
      const res = await fetch("/api/admin/bonuses", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const out = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        error?: string;
        message?: string;
      };
      if (!res.ok || out.error) {
        toast.error(out.error ?? "İşlem başarısız oldu.");
        return false;
      }
      toast.success(out.message ?? okMessage);
      router.refresh(); // tablo anında güncellenir
      return true;
    } catch {
      toast.error("Bağlantı hatası, tekrar deneyin.");
      return false;
    } finally {
      setBusy(false);
    }
  };

  /** Durumu Aktif ↔ Pasif arasında değiştir (gerçek kayıt). */
  const toggleStatus = async (row: BonusRow) => {
    if (row.status === "Zamanlanmış") {
      toast.info(`“${row.name}” zamanlanmış — önce yayın takvimini düzenleyin.`);
      return;
    }
    await post({ action: "toggle", id: row.id }, "Durum güncellendi.");
  };

  /** Silme onayı — kaydı veritabanından kaldırır. */
  const confirmDelete = async () => {
    if (!pendingDelete) return;
    const ok = await post({ action: "delete", id: pendingDelete.id }, "Silindi.");
    if (ok) setPendingDelete(null);
  };

  /** Tanımla / Düzenle formunu aç. */
  const openForm = (row?: BonusRow) => {
    setErrors({});
    if (row) {
      setEditing(row);
      setForm({
        name: row.name,
        type: row.type,
        value: String(row.value),
        max_amount: String(row.max_amount),
        min_deposit: String(row.min_deposit),
        wagering: String(row.wagering),
        starts_at: row.starts_at.slice(0, 10),
        ends_at: row.ends_at.slice(0, 10),
      });
    } else {
      setEditing(null);
      setForm(EMPTY_BONUS);
    }
    setCreateOpen(true);
  };

  /** Formu doğrula ve kaydet (gerçek kayıt). */
  const submitForm = async () => {
    const errs = validateFields(BONUS_FIELDS, form);
    setErrors(errs);
    if (Object.keys(errs).length > 0 || busy) return;

    const ok = await post(
      {
        action: editing ? "update" : "create",
        id: editing?.id,
        name: form.name,
        type: form.type,
        value: Number(form.value),
        max_amount: Number(form.max_amount),
        min_deposit: Number(form.min_deposit),
        wagering: Number(form.wagering),
        starts_at: form.starts_at,
        ends_at: form.ends_at,
        active: editing ? editing.status !== "Pasif" : true,
      },
      "Bonus tanımlandı.",
    );
    if (ok) {
      setCreateOpen(false);
      setEditing(null);
    }
  };

  const columns: Column<BonusRow>[] = [
    {
      key: "name",
      header: "Bonus",
      render: (r) => (
        <span>
          <span className="font-medium text-fg">{r.name}</span>
          <span className="ml-1.5 text-[12.5px] text-fg-muted">{r.type}</span>
        </span>
      ),
    },
    {
      key: "value",
      header: "Değer",
      render: (r) => <span className="font-medium tabular-nums text-fg">%{r.value}</span>,
      align: "right",
    },
    {
      key: "max_amount",
      header: "Max bonus",
      render: (r) => formatTRY(r.max_amount),
      align: "right",
    },
    {
      key: "min_deposit",
      header: "Min yatırım",
      render: (r) => formatTRY(r.min_deposit),
      align: "right",
    },
    {
      key: "wagering",
      header: "Çevrim",
      render: (r) => <span className="tabular-nums">{r.wagering}x</span>,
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
    {
      key: "claim_count",
      header: "Kullanım",
      render: (r) => <span className="tabular-nums">{r.claim_count.toLocaleString("tr-TR")}</span>,
      align: "right",
    },
    {
      key: "total_cost",
      header: "Maliyet",
      render: (r) => <span className="text-fg-secondary">{formatTRY(r.total_cost)}</span>,
      align: "right",
    },
    {
      key: "status",
      header: "Durum",
      render: (r) => (
        <button
          type="button"
          aria-label={`${r.name} durumunu değiştir`}
          onClick={() => toggleStatus(r)}
          title="Durumu değiştir (Aktif ↔ Pasif)"
          className="rounded-md transition-opacity hover:opacity-80"
        >
          <Badge tone={STATUS_TONES[r.status]}>{r.status}</Badge>
        </button>
      ),
    },
    {
      key: "actions",
      header: "",
      render: (r) => (
        <span className="flex items-center justify-end gap-1">
          <button
            type="button"
            onClick={() => openForm(r)}
            className="rounded-md px-2 py-1 text-[12.5px] font-medium text-primary hover:bg-primary-soft"
          >
            Düzenle
          </button>
          <button
            type="button"
            aria-label={`${r.name} sil`}
            onClick={() => setPendingDelete(r)}
            className="rounded-md p-1.5 text-fg-faint transition-colors hover:bg-danger-soft hover:text-danger"
          >
            <Trash2 className="size-3.5" />
          </button>
        </span>
      ),
    },
  ];

  /** Lokal kayıt yok — sayfa sonuçları doğrudan veritabanından gelir. */
  const rows = result.rows;

  return (
    <div className="space-y-4">
      <PageHeader
        icon={BadgePercent}
        title="Bonuslar"
        count={result.total}
        countLabel="bonus"
        description="Promosyon tanımları — değer, çevrim şartı, dönem ve kullanım sayıları."
        action={
          <button
            type="button"
            onClick={() => openForm()}
            className="inline-flex items-center gap-1.5 rounded-md bg-primary px-3 py-1.5 text-[13px] font-medium text-primary-fg transition-colors hover:bg-primary-hover"
          >
            <Plus className="size-3.5" /> Yeni Bonus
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
            { value: "Zamanlanmış", label: `Zamanlanmış (${result.counts.scheduled})` },
            { value: "Pasif", label: `Pasif (${result.counts.passive})` },
          ]}
        />
      </div>

      <form onSubmit={(e) => { e.preventDefault(); apply(); }}>
        <FilterBar onReset={reset}>
          <FilterField label="Tür" className="w-full sm:w-48">
            <SelectInput
              value={values.type}
              onChange={(v) => set("type", v)}
              options={[
                { value: "all", label: "Tüm türler" },
                { value: "Hoş Geldin", label: "Hoş Geldin" },
                { value: "Yatırım", label: "Yatırım" },
                { value: "Yüzde", label: "Yüzde" },
                { value: "Kayıp", label: "Kayıp" },
                { value: "Manuel", label: "Manuel" },
                { value: "Deneme", label: "Deneme" },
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
            <SearchInput value={values.q} onChange={(v) => set("q", v)} placeholder="Bonus adı, tür…" />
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
        emptyTitle="Bonus bulunamadı"
        emptyHint="Seçili filtrelerle eşleşen bonus tanımlı değil."
        pagination={{
          page: query.page,
          pageSize: query.pageSize,
          total: result.total,
          onPageChange: (p) => patch({ page: String(p) }),
          onPageSizeChange: (n) => patch({ size: String(n), page: "1" }),
        }}
      />

      <FormModal
        open={createOpen}
        title={editing ? "Bonusu Düzenle" : "Yeni Bonus Tanımla"}
        description={
          editing
            ? `“${editing.name}” kaydını güncelleyin.`
            : "Yeni bir promosyon tanımlayın — alanları doldurup kaydedin."
        }
        fields={BONUS_FIELDS}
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
          setCreateOpen(false);
          setEditing(null);
        }}
        onSubmit={submitForm}
        submitLabel={editing ? "Değişiklikleri Kaydet" : "Tanımla"}
      />

      <ConfirmDialog
        open={pendingDelete !== null}
        title="Bonusu Sil"
        message={
          pendingDelete ? (
            <>
              <b>{pendingDelete.name}</b> tanımı silinecek. Bu bonusu alan{" "}
              {pendingDelete.claim_count.toLocaleString("tr-TR")} üye etkilenmeyecek ancak yeni
              başvuru alınamaz. Bu işlem geri alınamaz.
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
