"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { CreditCard, Filter, Plus, Trash2 } from "lucide-react";
import { PageHeader } from "@/components/ui/page-header";
import { FilterBar, FilterField, SearchInput, SelectInput } from "@/components/ui/filter-bar";
import { Segment } from "@/components/ui/segment";
import { DataTable, type Column } from "@/components/ui/data-table";
import { Badge } from "@/components/ui/badge";
import { FormModal, validateFields, DetailRows, type FieldDef } from "@/components/ui/form-modal";
import { ConfirmDialog, Modal } from "@/components/ui/modal";
import { useToast } from "@/components/ui/toast";
import { useFilters } from "@/hooks/use-filters";
import { formatDate, formatTRY } from "@/lib/format";
import type { PaymentMethodQuery, PaymentMethodResult, PaymentMethod } from "@/lib/data/payment-methods";

const DEFAULTS: Record<string, string> = {
  kind: "all",
  enabled: "all",
  q: "",
  page: "1",
  size: "20",
};

const METHOD_FIELDS: FieldDef[] = [
  { name: "name", label: "Yöntem adı", required: true, placeholder: "ör. Papara" },
  {
    name: "kind",
    label: "Tür",
    type: "select",
    required: true,
    options: ["Banka", "Kripto", "Cüzdan", "Kart"].map((v) => ({ value: v, label: v })),
  },
  {
    name: "min_amount",
    label: "Min tutar (₺)",
    type: "number",
    required: true,
    min: 0,
    validate: (v) => (Number(v) > 0 ? null : "Min tutar sıfırdan büyük olmalıdır."),
  },
  { name: "max_amount", label: "Max tutar (₺)", type: "number", required: true, min: 0 },
  { name: "fee_pct", label: "Ücret oranı (%)", type: "number", required: true, min: 0, max: 100 },
  { name: "fee_fixed", label: "Sabit ücret (₺)", type: "number", required: true, min: 0 },
  { name: "priority", label: "Öncelik", type: "number", required: true, min: 0 },
  {
    name: "enabled",
    label: "Durum",
    type: "select",
    required: true,
    options: [
      { value: "on", label: "Aktif" },
      { value: "off", label: "Pasif" },
    ],
  },
];

export function PaymentMethodsView({ query, result }: { query: PaymentMethodQuery; result: PaymentMethodResult }) {
  const { values, set, apply, reset, patch } = useFilters(DEFAULTS);
  const toast = useToast();
  const router = useRouter();

  const [busy, setBusy] = useState(false);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<PaymentMethod | null>(null);
  const [form, setForm] = useState<Record<string, string>>({});
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [pendingDelete, setPendingDelete] = useState<PaymentMethod | null>(null);
  const [detail, setDetail] = useState<PaymentMethod | null>(null);

  const openForm = (row?: PaymentMethod) => {
    setErrors({});
    if (row) {
      setEditing(row);
      setForm({
        name: row.name,
        kind: row.kind,
        min_amount: String(row.min_amount),
        max_amount: String(row.max_amount),
        fee_pct: String(row.fee_pct),
        fee_fixed: String(row.fee_fixed),
        priority: String(row.priority),
        enabled: row.enabled ? "on" : "off",
      });
    } else {
      setEditing(null);
      setForm({
        name: "",
        kind: "Banka",
        min_amount: "100",
        max_amount: "100000",
        fee_pct: "0",
        fee_fixed: "0",
        priority: "100",
        enabled: "on",
      });
    }
    setOpen(true);
  };

  const submit = async () => {
    const errs = validateFields(METHOD_FIELDS, form);
    setErrors(errs);
    if (Object.keys(errs).length > 0) return;

    if (Number(form.max_amount) <= Number(form.min_amount)) {
      setErrors((p) => ({ ...p, max_amount: "Max tutar min tutardan büyük olmalıdır." }));
      return;
    }
    if (busy) return;
    setBusy(true);
    try {
      const res = await fetch("/api/admin/payment-methods", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: editing ? "update" : "create",
          id: editing?.id,
          label: form.name,
          kind: form.kind,
          min_amount: Number(form.min_amount),
          max_amount: Number(form.max_amount),
          fee_pct: Number(form.fee_pct),
          fee_fixed: Number(form.fee_fixed),
          sort_order: Number(form.priority),
          active: form.enabled === "on",
        }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string; message?: string };
      if (!res.ok) {
        toast.error(data?.error ?? "Kaydedilemedi.");
        return;
      }
      toast.success(data?.message ?? "Kaydedildi.");
      setOpen(false);
      setEditing(null);
      router.refresh();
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
      const res = await fetch("/api/admin/payment-methods", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "delete", id: pendingDelete.id }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string; message?: string };
      if (!res.ok) {
        toast.error(data?.error ?? "Silinemedi.");
        return;
      }
      toast.success(data?.message ?? "Silindi.");
      setPendingDelete(null);
      router.refresh();
    } catch {
      toast.error("Bağlantı hatası, tekrar deneyin.");
    } finally {
      setBusy(false);
    }
  };

  const columns: Column<PaymentMethod>[] = [
    {
      key: "name",
      header: "Yöntem",
      render: (r) => (
        <span className="flex items-center gap-2">
          <span className="font-medium text-fg">{r.name}</span>
          <Badge>{r.kind}</Badge>
        </span>
      ),
    },
    {
      key: "priority",
      header: "Öncelik",
      render: (r) => <span className="tabular-nums text-fg-muted">{r.priority}</span>,
      align: "right",
    },
    {
      key: "limits",
      header: "Limit",
      render: (r) => (
        <span className="whitespace-nowrap text-[12.5px] text-fg-secondary">
          {formatTRY(r.min_amount)} → {formatTRY(r.max_amount)}
        </span>
      ),
      align: "right",
    },
    {
      key: "fee",
      header: "Ücret",
      render: (r) => (
        <span className="tabular-nums">
          %{r.fee_pct}
          {r.fee_fixed > 0 && <span className="text-fg-muted"> + {formatTRY(r.fee_fixed)}</span>}
        </span>
      ),
      align: "right",
    },
    {
      key: "deposit_count_30d",
      header: "30g işlem",
      render: (r) => <span className="tabular-nums">{r.deposit_count_30d.toLocaleString("tr-TR")}</span>,
      align: "right",
    },
    {
      key: "deposit_amount_30d",
      header: "30g hacim",
      render: (r) => formatTRY(r.deposit_amount_30d),
      align: "right",
    },
    {
      key: "enabled",
      header: "Durum",
      render: (r) =>
        r.enabled ? <Badge tone="success">Aktif</Badge> : <Badge tone="neutral">Pasif</Badge>,
    },
    {
      key: "last_updated_at",
      header: "Güncelleme",
      render: (r) => <span className="whitespace-nowrap text-[12.5px] text-fg-muted">{formatDate(r.last_updated_at)}</span>,
    },
    {
      key: "actions",
      header: "",
      render: (r) => (
        <span className="flex items-center justify-end gap-1">
          <button
            type="button"
            onClick={() => setDetail(r)}
            className="inline-flex items-center gap-1.5 rounded-md border border-line px-2.5 py-1 text-[12.5px] font-medium text-fg-secondary transition-colors hover:bg-fill-1"
          >
            İncele
          </button>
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

  const rows = result.rows;

  return (
    <div className="space-y-4">
      <PageHeader
        icon={CreditCard}
        title="Ödeme Yöntemleri"
        count={result.total}
        countLabel="yöntem"
        description="Yatırım yöntemleri — limit, ücret, öncelik ve 30 günlük hacim."
        action={
          <button
            type="button"
            onClick={() => openForm()}
            className="inline-flex items-center gap-1.5 rounded-md bg-primary px-3 py-1.5 text-[13px] font-medium text-primary-fg transition-colors hover:bg-primary-hover"
          >
            <Plus className="size-3.5" /> Yöntem Ekle
          </button>
        }
      />

      <div className="max-w-lg">
        <Segment
          value={query.enabled ?? "all"}
          onChange={(v) => patch({ enabled: v, page: "1" })}
          options={[
            { value: "all", label: `Tümü (${result.counts.all})` },
            { value: "on", label: `Aktif (${result.counts.enabled})` },
            { value: "off", label: `Pasif (${result.counts.disabled})` },
          ]}
        />
      </div>

      <form onSubmit={(e) => { e.preventDefault(); apply(); }}>
        <FilterBar onReset={reset}>
          <FilterField label="Tür" className="w-full sm:w-44">
            <SelectInput
              value={values.kind}
              onChange={(v) => set("kind", v)}
              options={[
                { value: "all", label: "Tüm türler" },
                { value: "Banka", label: "Banka" },
                { value: "Kripto", label: "Kripto" },
                { value: "Cüzdan", label: "Cüzdan" },
                { value: "Kart", label: "Kart" },
              ]}
            />
          </FilterField>
          <FilterField label="Ara" className="w-full sm:flex-1">
            <SearchInput value={values.q} onChange={(v) => set("q", v)} placeholder="Yöntem adı…" />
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
        emptyTitle="Ödeme yöntemi bulunamadı"
        emptyHint="Seçili filtrelerle eşleşen yöntem yok."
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
        title={editing ? "Yöntemi Düzenle" : "Yeni Ödeme Yöntemi"}
        description={
          editing ? `“${editing.name}” limitlerini ve ücretlerini güncelleyin.` : "Yatırım için yeni bir yöntem tanımlayın."
        }
        fields={METHOD_FIELDS}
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
        submitLabel={editing ? "Kaydet" : "Yöntem Ekle"}
      />

      <ConfirmDialog
        open={pendingDelete !== null}
        title="Ödeme Yöntemini Sil"
        message={
          pendingDelete ? (
            <>
              <b>{pendingDelete.name}</b> yöntemi oyuncu arayüzünden kaldırılacak. Son 30 günde{" "}
              {pendingDelete.deposit_count_30d.toLocaleString("tr-TR")} yatırım bu yöntemle yapıldı. Bu işlem
              geri alınamaz.
            </>
          ) : null
        }
        confirmLabel="Sil"
        onConfirm={confirmDelete}
        onCancel={() => setPendingDelete(null)}
      />

      <Modal
        open={detail !== null}
        onClose={() => setDetail(null)}
        title="Ödeme Yöntemi Detayı"
        description={detail ? `${detail.name} · ${detail.kind}` : undefined}
        footer={
          <button
            type="button"
            onClick={() => setDetail(null)}
            className="h-10 rounded-lg bg-primary px-5 text-sm font-semibold text-primary-fg transition-colors hover:bg-primary-hover"
          >
            Kapat
          </button>
        }
      >
        {detail && (
          <DetailRows
            rows={[
              ["Yöntem", detail.name],
              ["Tür", detail.kind],
              [
                "Durum",
                detail.enabled ? (
                  <Badge tone="success">Aktif</Badge>
                ) : (
                  <Badge tone="neutral">Pasif</Badge>
                ),
              ],
              ["Limit", `${formatTRY(detail.min_amount)} → ${formatTRY(detail.max_amount)}`],
              [
                "Ücret",
                `%${detail.fee_pct}${detail.fee_fixed > 0 ? ` + ${formatTRY(detail.fee_fixed)}` : ""}`,
              ],
              ["Öncelik", String(detail.priority)],
              ["30 günlük işlem", detail.deposit_count_30d.toLocaleString("tr-TR")],
              ["30 günlük hacim", formatTRY(detail.deposit_amount_30d)],
              ["Güncelleme", formatDate(detail.last_updated_at)],
            ]}
          />
        )}
      </Modal>
    </div>
  );
}
