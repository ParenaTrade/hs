"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Puzzle, Filter, Plus, RefreshCw, Trash2 } from "lucide-react";
import { PageHeader } from "@/components/ui/page-header";
import { FilterBar, FilterField, SearchInput, SelectInput } from "@/components/ui/filter-bar";
import { Segment } from "@/components/ui/segment";
import { DataTable, type Column } from "@/components/ui/data-table";
import { Badge } from "@/components/ui/badge";
import { FormModal, validateFields, type FieldDef } from "@/components/ui/form-modal";
import { ConfirmDialog } from "@/components/ui/modal";
import { useToast } from "@/components/ui/toast";
import { useFilters } from "@/hooks/use-filters";
import { formatDateTime, formatTRY } from "@/lib/format";
import type { ProviderQuery, ProviderResult, ProviderRow } from "@/lib/data/providers";

const DEFAULTS: Record<string, string> = {
  status: "all",
  q: "",
  page: "1",
  size: "20",
};

const STATUS_TONES: Record<string, "success" | "neutral" | "warning"> = {
  Aktif: "success",
  Pasif: "neutral",
  "Sözleşme Bekliyor": "warning",
};

const PROVIDER_FIELDS: FieldDef[] = [
  { name: "name", label: "Sağlayıcı adı", required: true, placeholder: "ör. Pragmatic Play" },
  {
    name: "code",
    label: "Kod",
    required: true,
    placeholder: "PRAGMATIC",
    validate: (v) => (/^[A-Z0-9_]+$/.test(v) ? null : "Sadece büyük harf, rakam ve alt çizgi."),
  },
  {
    name: "category",
    label: "Kategori",
    type: "select",
    required: true,
    options: ["Slot", "Canlı Casino", "Spor", "Masa Oyunları", "Tur Oyunları"].map((v) => ({
      value: v,
      label: v,
    })),
  },
  {
    name: "status",
    label: "Durum",
    type: "select",
    required: true,
    options: ["Aktif", "Pasif", "Sözleşme Bekliyor"].map((v) => ({ value: v, label: v })),
  },
  { name: "api_url", label: "API adresi", required: true, placeholder: "https://api.ornek.com/v1" },
  { name: "revenue_share", label: "Gelir paylaşımı (%)", type: "number", required: true, min: 0, max: 100 },
];

export function ProvidersView({ query, result }: { query: ProviderQuery; result: ProviderResult }) {
  const { values, set, apply, reset, patch } = useFilters(DEFAULTS);
  const toast = useToast();
  const router = useRouter();

  const [busy, setBusy] = useState(false);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<ProviderRow | null>(null);
  const [form, setForm] = useState<Record<string, string>>({});
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [pendingDelete, setPendingDelete] = useState<ProviderRow | null>(null);

  const openForm = (row?: ProviderRow) => {
    setErrors({});
    if (row) {
      setEditing(row);
      setForm({
        name: row.name,
        code: row.code,
        category: row.category,
        status: row.status,
        api_url: row.api_url,
        revenue_share: String(row.revenue_share),
      });
    } else {
      setEditing(null);
      setForm({
        name: "",
        code: "",
        category: "Slot",
        status: "Sözleşme Bekliyor",
        api_url: "",
        revenue_share: "",
      });
    }
    setOpen(true);
  };

  const submit = async () => {
    const errs = validateFields(PROVIDER_FIELDS, form);
    setErrors(errs);
    if (Object.keys(errs).length > 0 || busy) return;
    setBusy(true);
    try {
      const res = await fetch("/api/admin/providers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: editing ? "update" : "create",
          id: editing?.id,
          name: form.name,
          code: form.code,
          category: form.category,
          status: form.status,
          api_url: form.api_url,
          revenue_share: Number(form.revenue_share),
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
      const res = await fetch("/api/admin/providers", {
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

  const columns: Column<ProviderRow>[] = [
    {
      key: "name",
      header: "Sağlayıcı",
      render: (r) => (
        <span>
          <span className="font-medium text-fg">{r.name}</span>
          <span className="ml-1.5 font-mono text-[12px] text-fg-muted">{r.code}</span>
        </span>
      ),
    },
    { key: "category", header: "Kategori", render: (r) => <Badge>{r.category}</Badge> },
    {
      key: "game_count",
      header: "Oyun",
      render: (r) => <span className="tabular-nums">{r.game_count}</span>,
      align: "right",
    },
    {
      key: "revenue_share",
      header: "Paylaşım",
      render: (r) => <span className="tabular-nums">%{r.revenue_share}</span>,
      align: "right",
    },
    {
      key: "turnover_30d",
      header: "30g ciro",
      render: (r) => formatTRY(r.turnover_30d),
      align: "right",
    },
    {
      key: "ggr_30d",
      header: "30g GGR",
      render: (r) => <span className="text-success">{formatTRY(r.ggr_30d)}</span>,
      align: "right",
    },
    {
      key: "api_url",
      header: "API",
      render: (r) => (
        <code className="max-w-[240px] truncate font-mono text-[12px] text-fg-muted">{r.api_url}</code>
      ),
    },
    {
      key: "last_sync_at",
      header: "Son senkron",
      render: (r) => <span className="whitespace-nowrap text-[12.5px] text-fg-muted">{formatDateTime(r.last_sync_at)}</span>,
    },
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
            onClick={async () => {
              try {
                const res = await fetch("/api/admin/providers", {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({ action: "sync", providerId: r.id }),
                });
                const out = (await res.json().catch(() => ({}))) as {
                  ok?: boolean;
                  error?: string;
                  message?: string;
                };
                if (!res.ok || out.error) {
                  toast.error(out.error ?? "Senkronizasyon başarısız.");
                  return;
                }
                toast.success(out.message ?? "Senkronize edildi.");
                router.refresh(); // tablo anında güncellenir
              } catch {
                toast.error("İşlem sırasında hata oluştu.");
              }
            }}
            className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[12.5px] font-medium text-primary hover:bg-primary-soft"
          >
            <RefreshCw className="size-3" /> Senkronize Et
          </button>
          <button
            type="button"
            onClick={() => openForm(r)}
            className="rounded-md px-2 py-1 text-[12.5px] font-medium text-fg-secondary hover:bg-fill-1"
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

  const rows = result.rows;

  return (
    <div className="space-y-4">
      <PageHeader
        icon={Puzzle}
        title="Oyun Sağlayıcıları"
        count={result.total}
        countLabel="sağlayıcı"
        description="API entegrasyonları, paylaşım oranları ve 30 günlük finansal özet."
        action={
          <button
            type="button"
            onClick={() => openForm()}
            className="inline-flex items-center gap-1.5 rounded-md bg-primary px-3 py-1.5 text-[13px] font-medium text-primary-fg transition-colors hover:bg-primary-hover"
          >
            <Plus className="size-3.5" /> Sağlayıcı Ekle
          </button>
        }
      />

      <div className="max-w-2xl">
        <Segment
          value={query.status ?? "all"}
          onChange={(v) => patch({ status: v, page: "1" })}
          options={[
            { value: "all", label: `Tümü (${result.counts.all})` },
            { value: "Aktif", label: `Aktif (${result.counts.active})` },
            { value: "Sözleşme Bekliyor", label: `Bekliyor (${result.counts.pending})` },
            { value: "Pasif", label: `Pasif (${result.counts.passive})` },
          ]}
        />
      </div>

      <form onSubmit={(e) => { e.preventDefault(); apply(); }}>
        <FilterBar onReset={reset}>
          <FilterField label="Ara" className="w-full sm:flex-1">
            <SearchInput value={values.q} onChange={(v) => set("q", v)} placeholder="Sağlayıcı adı, kod, kategori…" />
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
        emptyTitle="Sağlayıcı bulunamadı"
        emptyHint="Arama terimiyle eşleşen sağlayıcı yok."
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
        title={editing ? "Sağlayıcıyı Düzenle" : "Yeni Sağlayıcı"}
        description={
          editing ? `“${editing.name}” entegrasyonunu güncelleyin.` : "API entegrasyonu tanımlayın."
        }
        fields={PROVIDER_FIELDS}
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
        submitLabel={editing ? "Kaydet" : "Sağlayıcı Ekle"}
      />

      <ConfirmDialog
        open={pendingDelete !== null}
        title="Sağlayıcıyı Sil"
        message={
          pendingDelete ? (
            <>
              <b>{pendingDelete.name}</b> ({pendingDelete.code}) entegrasyonu kaldırılacak ve{" "}
              {pendingDelete.game_count} oyun pasifleşecek. Bu işlem geri alınamaz.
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
