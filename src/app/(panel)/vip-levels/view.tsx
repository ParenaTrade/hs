"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Crown, Plus } from "lucide-react";
import { PageHeader } from "@/components/ui/page-header";
import { DataTable, type Column } from "@/components/ui/data-table";
import { Badge } from "@/components/ui/badge";
import { FormModal, validateFields, type FieldDef } from "@/components/ui/form-modal";
import { useToast } from "@/components/ui/toast";
import { formatTRY } from "@/lib/format";
import type { VipLevel } from "@/lib/data/vip";

const VIP_FIELDS: FieldDef[] = [
  { name: "name", label: "Seviye adı", required: true, placeholder: "ör. Platin" },
  { name: "level", label: "Seviye no", type: "number", required: true, min: 1 },
  { name: "min_points", label: "Min puan", type: "number", required: true, min: 0 },
  { name: "cashback_pct", label: "Cashback (%)", type: "number", required: true, min: 0, max: 100 },
  { name: "monthly_bonus", label: "Aylık bonus (₺)", type: "number", required: true, min: 0 },
  { name: "withdrawal_limit", label: "Çekim limiti (₺)", type: "number", required: true, min: 0 },
  {
    name: "support_level",
    label: "Destek seviyesi",
    type: "select",
    required: true,
    options: ["Standart", "Öncelikli", "VIP Hat", "Kişisel Manager"].map((v) => ({ value: v, label: v })),
  },
  {
    name: "perks",
    label: "Ayrıcalıklar",
    type: "textarea",
    hint: "Her ayrıcalığı virgülle ayırın.",
    required: true,
  },
];

export function VipLevelsView({ rows }: { rows: VipLevel[] }) {
  const toast = useToast();
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<VipLevel | null>(null);
  const [form, setForm] = useState<Record<string, string>>({});
  const [errors, setErrors] = useState<Record<string, string>>({});

  const openForm = (row?: VipLevel) => {
    setErrors({});
    if (row) {
      setEditing(row);
      setForm({
        name: row.name,
        level: String(row.level),
        min_points: String(row.min_points),
        cashback_pct: String(row.cashback_pct),
        monthly_bonus: String(row.monthly_bonus),
        withdrawal_limit: String(row.withdrawal_limit),
        support_level: row.support_level,
        perks: row.perks.join(", "),
      });
    } else {
      setEditing(null);
      setForm({
        name: "",
        level: String(rows.length + 1),
        min_points: "",
        cashback_pct: "",
        monthly_bonus: "0",
        withdrawal_limit: "",
        support_level: "Standart",
        perks: "",
      });
    }
    setOpen(true);
  };

  const submit = async () => {
    const errs = validateFields(VIP_FIELDS, form);
    setErrors(errs);
    if (Object.keys(errs).length > 0 || busy) return;
    setBusy(true);
    try {
      const res = await fetch("/api/admin/vip-levels", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "save",
          id: editing?.id,
          name: form.name,
          level: Number(form.level),
          min_points: Number(form.min_points),
          cashback_pct: Number(form.cashback_pct),
          monthly_bonus: Number(form.monthly_bonus),
          withdrawal_limit: Number(form.withdrawal_limit),
          support_level: form.support_level,
          perks: form.perks
            .split(",")
            .map((p) => p.trim())
            .filter(Boolean),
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

  const columns: Column<VipLevel>[] = [
    {
      key: "level",
      header: "Seviye",
      render: (r) => (
        <span className="flex items-center gap-2">
          <span className="flex size-7 items-center justify-center rounded-full bg-fill-1 text-[13px] font-semibold text-fg">
            {r.level}
          </span>
          <span className="font-medium text-fg">{r.name}</span>
        </span>
      ),
    },
    {
      key: "min_points",
      header: "Min puan",
      render: (r) => <span className="tabular-nums">{r.min_points.toLocaleString("tr-TR")}</span>,
      align: "right",
    },
    {
      key: "cashback_pct",
      header: "Cashback",
      render: (r) => <span className="font-medium tabular-nums text-fg">%{r.cashback_pct}</span>,
      align: "right",
    },
    {
      key: "monthly_bonus",
      header: "Aylık bonus",
      render: (r) => (r.monthly_bonus > 0 ? formatTRY(r.monthly_bonus) : <span className="text-fg-faint">—</span>),
      align: "right",
    },
    {
      key: "withdrawal_limit",
      header: "Çekim limiti",
      render: (r) => formatTRY(r.withdrawal_limit),
      align: "right",
    },
    { key: "support_level", header: "Destek", render: (r) => <Badge>{r.support_level}</Badge> },
    {
      key: "member_count",
      header: "Üye",
      render: (r) => (
        <span className="tabular-nums">{r.member_count.toLocaleString("tr-TR")}</span>
      ),
      align: "right",
    },
    {
      key: "perks",
      header: "Ayrıcalıklar",
      render: (r) => (
        <div className="flex max-w-[380px] flex-wrap gap-1">
          {r.perks.map((p) => (
            <span key={p} className="rounded bg-fill-1 px-1.5 py-0.5 text-[11.5px] text-fg-secondary">
              {p}
            </span>
          ))}
        </div>
      ),
    },
    {
      key: "actions",
      header: "",
      render: (r) => (
        <button
          type="button"
          onClick={() => openForm(r)}
          className="rounded-md px-2 py-1 text-[12.5px] font-medium text-primary hover:bg-primary-soft"
        >
          Düzenle
        </button>
      ),
    },
  ];

  return (
    <div className="space-y-4">
      <PageHeader
        icon={Crown}
        title="VIP Seviyeleri"
        count={rows.length}
        countLabel="seviye"
        description="Cashback, aylık bonus ve çekim limiti tanımları — seviye başına ayrıcalıklar."
        action={
          <button
            type="button"
            onClick={() => openForm()}
            className="inline-flex items-center gap-1.5 rounded-md bg-primary px-3 py-1.5 text-[13px] font-medium text-primary-fg transition-colors hover:bg-primary-hover"
          >
            <Plus className="size-3.5" /> Yeni Seviye
          </button>
        }
      />

      <DataTable
        columns={columns}
        rows={rows}
        rowKey={(r) => r.id}
        emptyTitle="VIP seviyesi yok"
        emptyHint="Tanımlı VIP seviyesi bulunmuyor."
      />

      <FormModal
        open={open}
        title={editing ? "VIP Seviyesini Düzenle" : "Yeni VIP Seviyesi"}
        description={
          editing ? `“${editing.name}” seviyesinin şartlarını güncelleyin.` : "Yeni bir VIP seviyesi tanımlayın."
        }
        fields={VIP_FIELDS}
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
        submitLabel={editing ? "Kaydet" : "Seviye Ekle"}
      />
    </div>
  );
}
