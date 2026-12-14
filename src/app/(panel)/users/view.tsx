"use client";

import { useState } from "react";
import Link from "next/link";
import { Users, Bell } from "lucide-react";
import { PageHeader } from "@/components/ui/page-header";
import { FilterBar, FilterField, SearchInput, DateInput, NumberInput, SelectInput } from "@/components/ui/filter-bar";
import { DataTable, type Column } from "@/components/ui/data-table";
import { Badge, StatusBadge } from "@/components/ui/badge";
import { FormModal, validateFields, type FieldDef } from "@/components/ui/form-modal";
import { useToast } from "@/components/ui/toast";
import { useFilters } from "@/hooks/use-filters";
import { formatDate, formatTRY } from "@/lib/format";
import type { Member } from "@/lib/types";
import type { MemberQuery, MemberResult } from "@/lib/data/members";

const NOTIFY_FIELDS: FieldDef[] = [
  {
    name: "audience",
    label: "Hedef kitle",
    type: "select",
    required: true,
    options: [
      { value: "all", label: "Tüm üyeler" },
      { value: "active", label: "Yalnızca aktif üyeler" },
      { value: "suspended", label: "Yalnızca askıdakiler" },
      { value: "vip", label: "Yalnızca VIP üyeler" },
    ],
  },
  {
    name: "message",
    label: "Bildirim metni",
    type: "textarea",
    required: true,
    placeholder: "Örn: Yatırımınıza %25 bonus sizi bekliyor!",
    validate: (v) => (v.length >= 10 ? null : "Bildirim en az 10 karakter olmalıdır."),
  },
];

const DEFAULTS: Record<string, string> = {
  q: "",
  status: "all",
  verify: "all",
  from: "",
  to: "",
  min: "",
  max: "",
  sort: "created",
  page: "1",
  size: "20",
};

export function MembersView({ query, result }: { query: MemberQuery; result: MemberResult }) {
  const { values, set, apply, reset, patch } = useFilters(DEFAULTS);
  const toast = useToast();

  const [notifyOpen, setNotifyOpen] = useState(false);
  const [notifyForm, setNotifyForm] = useState<Record<string, string>>({
    audience: "all",
    message: "",
  });
  const [notifyErrors, setNotifyErrors] = useState<Record<string, string>>({});

  const submitNotify = async () => {
    const errs = validateFields(NOTIFY_FIELDS, notifyForm);
    setNotifyErrors(errs);
    if (Object.keys(errs).length > 0) return;

    try {
      const res = await fetch("/api/admin/members", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "notify",
          audience: notifyForm.audience,
          message: notifyForm.message,
        }),
      });
      const out = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        error?: string;
        message?: string;
      };
      if (!res.ok || out.error) {
        toast.error(out.error ?? "Bildirim gönderilemedi.");
        return;
      }
      toast.success(out.message ?? "Bildirim kuyruğa alındı.");
      setNotifyOpen(false);
      setNotifyForm({ audience: "all", message: "" });
      setNotifyErrors({});
    } catch {
      toast.error("İşlem sırasında hata oluştu.");
    }
  };

  const columns: Column<Member>[] = [
    {
      key: "customer",
      header: "Müşteri",
      render: (m) => (
        <div className="flex items-center gap-2.5">
          <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-fill-2 text-[12px] font-bold uppercase text-fg-muted">
            {m.username.slice(0, 2)}
          </span>
          <div className="min-w-0">
            <Link
              href={`/users/${m.id}`}
              className="block truncate font-medium text-fg hover:text-primary hover:underline"
              onClick={(e) => e.stopPropagation()}
            >
              {m.first_name && m.last_name ? `${m.first_name} ${m.last_name}` : `@${m.username}`}
            </Link>
            <span className="block truncate text-[12.5px] text-fg-faint">@{m.username}</span>
          </div>
        </div>
      ),
    },
    {
      key: "email",
      header: "E-posta",
      render: (m) => <span className="text-[13px] text-fg-muted">{m.email ?? "—"}</span>,
    },
    {
      key: "phone",
      header: "Telefon",
      render: (m) => (
        <span className="whitespace-nowrap text-[13px] text-fg-muted">{m.phone ?? "—"}</span>
      ),
    },
    {
      key: "tckn",
      header: "TCKN",
      render: (m) => (
        <span className="font-mono text-[12.5px] text-fg-muted">
          {m.tckn ? m.tckn.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, "$1 $2 $3 $4") : "—"}
        </span>
      ),
    },
    {
      key: "balance",
      header: "Bakiye",
      align: "right",
      render: (m) => (
        <span className="font-medium text-fg">{formatTRY(m.balance)}</span>
      ),
    },
    {
      key: "status",
      header: "Durum",
      render: (m) => (
        <div className="flex flex-wrap gap-1">
          <StatusBadge status={m.status} />
          {m.is_online && (
            <Badge tone="info">Çevrimiçi</Badge>
          )}
        </div>
      ),
    },
    {
      key: "created",
      header: "Kayıt",
      align: "right",
      render: (m) => (
        <span className="whitespace-nowrap text-[13px] text-fg-muted">
          {formatDate(m.created_at)}
        </span>
      ),
    },
  ];

  return (
    <div className="space-y-4">
      <PageHeader
        icon={Users}
        title="Müşteriler"
        count={result.total}
        countLabel="kayıt"
        description="Üye listesi, arama ve toplu işlemler."
        action={
          <button
            type="button"
            onClick={() => setNotifyOpen(true)}
            className="flex h-10 items-center gap-2 rounded-lg bg-primary px-4 text-sm font-semibold text-primary-fg transition-colors hover:bg-primary-hover"
          >
            <Bell className="size-4" />
            Toplu bildirim
          </button>
        }
      />

      {/* Özet kartları */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        <Summary label="Toplam" value={result.stats.total.toLocaleString("tr-TR")} />
        <Summary label="Aktif" value={result.stats.active.toLocaleString("tr-TR")} tone="text-success" />
        <Summary label="Askıda" value={result.stats.suspended.toLocaleString("tr-TR")} tone="text-warning" />
        <Summary label="Doğrulanmamış" value={result.stats.unverified.toLocaleString("tr-TR")} />
        <Summary label="7 gün yeni" value={result.stats.new7d.toLocaleString("tr-TR")} />
        <Summary label="Toplam bakiye" value={formatTRY(result.stats.balance)} />
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          apply();
        }}
      >
        <FilterBar onReset={reset}>
          <FilterField label="Arama" className="w-full sm:w-64">
            <SearchInput
              value={values.q}
              onChange={(v) => set("q", v)}
              placeholder="E-posta, ad, TCKN, telefon..."
            />
          </FilterField>

          <FilterField label="Durum" className="w-full sm:w-36">
            <SelectInput
              value={values.status}
              onChange={(v) => set("status", v)}
              options={[
                { value: "all", label: "Tümü" },
                { value: "active", label: "Aktif" },
                { value: "suspended", label: "Askıda" },
                { value: "deleted", label: "Silindi" },
              ]}
            />
          </FilterField>

          <FilterField label="Doğrulama" className="w-full sm:w-44">
            <SelectInput
              value={values.verify}
              onChange={(v) => set("verify", v)}
              options={[
                { value: "all", label: "Tümü" },
                { value: "verified", label: "Doğrulanmış" },
                { value: "unverified", label: "Doğrulanmamış" },
              ]}
            />
          </FilterField>

          <FilterField label="Kayıt başlangıç" className="w-full sm:w-40">
            <DateInput value={values.from} onChange={(v) => set("from", v)} />
          </FilterField>

          <FilterField label="Kayıt bitiş" className="w-full sm:w-40">
            <DateInput value={values.to} onChange={(v) => set("to", v)} />
          </FilterField>

          <FilterField label="Min bakiye" className="w-full sm:w-28">
            <NumberInput value={values.min} onChange={(v) => set("min", v)} placeholder="0" />
          </FilterField>

          <FilterField label="Max bakiye" className="w-full sm:w-28">
            <NumberInput value={values.max} onChange={(v) => set("max", v)} placeholder="∞" />
          </FilterField>

          <FilterField label="Sırala" className="w-full sm:w-40">
            <SelectInput
              value={values.sort}
              onChange={(v) => set("sort", v)}
              options={[
                { value: "created", label: "Kayıt" },
                { value: "balance", label: "Bakiye" },
              ]}
            />
          </FilterField>
        </FilterBar>
      </form>

      <DataTable
        columns={columns}
        rows={result.rows}
        rowKey={(m) => m.id}
        emptyTitle="Üye bulunamadı"
        emptyHint="Arama ve filtre kriterlerinize uyan bir üye yok."
        pagination={{
          page: query.page ?? 1,
          pageSize: query.pageSize ?? 20,
          total: result.total,
          onPageChange: (p) => patch({ page: String(p) }),
          onPageSizeChange: (n) => patch({ size: String(n), page: "1" }),
        }}
      />

      <FormModal
        open={notifyOpen}
        title="Toplu Bildirim Gönder"
        description="Seçili üye kitlesine anlık bildirim iletin."
        fields={NOTIFY_FIELDS}
        values={notifyForm}
        errors={notifyErrors}
        onChange={(name, value) => {
          setNotifyForm((prev) => ({ ...prev, [name]: value }));
          setNotifyErrors((prev) => {
            if (!prev[name]) return prev;
            const next = { ...prev };
            delete next[name];
            return next;
          });
        }}
        onClose={() => setNotifyOpen(false)}
        onSubmit={submitNotify}
        submitLabel="Gönder"
      />
    </div>
  );
}

function Summary({ label, value, tone }: { label: string; value: string; tone?: string }) {
  return (
    <div className="rounded-xl border border-line bg-surface p-3.5 shadow-card">
      <div className="text-[12.5px] text-fg-muted">{label}</div>
      <div className={`mt-0.5 text-lg font-semibold tracking-tight ${tone ?? "text-fg"}`}>
        {value}
      </div>
    </div>
  );
}
