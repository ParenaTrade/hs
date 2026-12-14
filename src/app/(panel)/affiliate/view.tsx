"use client";

import { useState } from "react";
import { Handshake, Filter, Plus } from "lucide-react";
import { PageHeader } from "@/components/ui/page-header";
import { FilterBar, FilterField, SearchInput, DateInput, SelectInput } from "@/components/ui/filter-bar";
import { Segment } from "@/components/ui/segment";
import { DataTable, type Column } from "@/components/ui/data-table";
import { Badge } from "@/components/ui/badge";
import { Stat } from "@/components/ui/card";
import { FormModal, validateFields, type FieldDef } from "@/components/ui/form-modal";
import { useToast } from "@/components/ui/toast";
import { useFilters } from "@/hooks/use-filters";
import { formatDate, formatTRY } from "@/lib/format";
import type { AffiliateQuery, AffiliateResult, AffiliateRow } from "@/lib/data/affiliate";

const INVITE_FIELDS: FieldDef[] = [
  {
    name: "email",
    label: "E-posta",
    type: "email",
    required: true,
    placeholder: "ortak@ornek.com",
  },
  {
    name: "level",
    label: "Seviye",
    type: "select",
    required: true,
    options: ["Standart", "Gümüş", "Altın", "Elmas"].map((v) => ({ value: v, label: v })),
  },
  {
    name: "commission",
    label: "Komisyon oranı (%)",
    type: "number",
    required: true,
    min: 0,
    max: 50,
  },
  {
    name: "note",
    label: "Not",
    type: "textarea",
    placeholder: "Davet koşulları / özel şartlar…",
  },
];

const DEFAULTS: Record<string, string> = {
  status: "all",
  level: "all",
  from: "",
  to: "",
  q: "",
  page: "1",
  size: "20",
};

const STATUS_TONES: Record<string, "success" | "neutral" | "warning"> = {
  Aktif: "success",
  Pasif: "neutral",
  İnceleniyor: "warning",
};

export function AffiliatesView({ query, result }: { query: AffiliateQuery; result: AffiliateResult }) {
  const { values, set, apply, reset, patch } = useFilters(DEFAULTS);
  const toast = useToast();

  const [inviteOpen, setInviteOpen] = useState(false);
  const [inviteForm, setInviteForm] = useState<Record<string, string>>({
    email: "",
    level: "Standart",
    commission: "25",
    note: "",
  });
  const [inviteErrors, setInviteErrors] = useState<Record<string, string>>({});

  const submitInvite = async () => {
    const errs = validateFields(INVITE_FIELDS, inviteForm);
    setInviteErrors(errs);
    if (Object.keys(errs).length > 0) return;

    try {
      const res = await fetch("/api/admin/affiliate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "invite",
          email: inviteForm.email,
          level: inviteForm.level,
          commission: inviteForm.commission,
          note: inviteForm.note,
        }),
      });
      const out = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        error?: string;
        message?: string;
      };
      if (!res.ok || out.error) {
        toast.error(out.error ?? "Davet gönderilemedi.");
        return;
      }
      toast.success(out.message ?? "Davet gönderildi.");
      setInviteOpen(false);
      setInviteForm({ email: "", level: "Standart", commission: "25", note: "" });
      setInviteErrors({});
    } catch {
      toast.error("İşlem sırasında hata oluştu.");
    }
  };

  const columns: Column<AffiliateRow>[] = [
    {
      key: "username",
      header: "Ortak",
      render: (r) => (
        <span>
          <span className="font-medium text-fg">{r.full_name}</span>
          <span className="ml-1.5 text-[12.5px] text-fg-muted">@{r.username}</span>
        </span>
      ),
    },
    { key: "level", header: "Seviye", render: (r) => <Badge tone="primary">{r.level}</Badge> },
    {
      key: "referral_count",
      header: "Davet",
      render: (r) => <span className="tabular-nums">{r.referral_count}</span>,
      align: "right",
    },
    {
      key: "active_players",
      header: "Aktif oyuncu",
      render: (r) => <span className="tabular-nums">{r.active_players}</span>,
      align: "right",
    },
    {
      key: "total_deposit",
      header: "Yatırım",
      render: (r) => formatTRY(r.total_deposit),
      align: "right",
    },
    {
      key: "commission_rate",
      header: "Komisyon",
      render: (r) => <span className="tabular-nums">%{r.commission_rate}</span>,
      align: "right",
    },
    {
      key: "commission_earned",
      header: "Kazanılan",
      render: (r) => <span className="font-medium tabular-nums text-fg">{formatTRY(r.commission_earned)}</span>,
      align: "right",
    },
    {
      key: "commission_paid",
      header: "Ödenen",
      render: (r) => <span className="text-success">{formatTRY(r.commission_paid)}</span>,
      align: "right",
    },
    {
      key: "status",
      header: "Durum",
      render: (r) => <Badge tone={STATUS_TONES[r.status]}>{r.status}</Badge>,
    },
    {
      key: "created_at",
      header: "Kayıt",
      render: (r) => <span className="whitespace-nowrap text-[12.5px] text-fg-muted">{formatDate(r.created_at)}</span>,
    },
  ];

  return (
    <div className="space-y-4">
      <PageHeader
        icon={Handshake}
        title="Ortaklar"
        count={result.total}
        countLabel="ortak"
        description="Affiliate ortakları — davet, yatırım ve komisyon performansı."
        action={
          <button
            type="button"
            onClick={() => setInviteOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-md bg-primary px-3 py-1.5 text-[13px] font-medium text-primary-fg transition-colors hover:bg-primary-hover"
          >
            <Plus className="size-3.5" /> Ortak Davet Et
          </button>
        }
      />

      <div className="grid gap-3 grid-cols-2 sm:grid-cols-4">
        <Stat label="Toplam komisyon" value={formatTRY(result.totals.commission)} />
        <Stat label="Ödenen" value={formatTRY(result.totals.paid)} />
        <Stat label="Ortak yatırım" value={formatTRY(result.totals.deposit)} />
        <Stat label="Aktif ortak" value={result.counts.active} />
      </div>

      <div className="max-w-xl">
        <Segment
          value={query.status ?? "all"}
          onChange={(v) => patch({ status: v, page: "1" })}
          options={[
            { value: "all", label: `Tümü (${result.counts.all})` },
            { value: "Aktif", label: `Aktif (${result.counts.active})` },
            { value: "İnceleniyor", label: `İnceleniyor (${result.counts.reviewing})` },
            { value: "Pasif", label: `Pasif (${result.counts.passive})` },
          ]}
        />
      </div>

      <form onSubmit={(e) => { e.preventDefault(); apply(); }}>
        <FilterBar onReset={reset}>
          <FilterField label="Seviye" className="w-full sm:w-44">
            <SelectInput
              value={values.level}
              onChange={(v) => set("level", v)}
              options={[
                { value: "all", label: "Tüm seviyeler" },
                { value: "Standart", label: "Standart" },
                { value: "Bronz", label: "Bronz" },
                { value: "Gümüş", label: "Gümüş" },
                { value: "Altın", label: "Altın" },
                { value: "Platin", label: "Platin" },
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
            <SearchInput value={values.q} onChange={(v) => set("q", v)} placeholder="Ortak adı, kullanıcı adı…" />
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
        rows={result.rows}
        rowKey={(r) => r.id}
        emptyTitle="Ortak bulunamadı"
        emptyHint="Seçili filtrelerle eşleşen ortak yok."
        pagination={{
          page: query.page,
          pageSize: query.pageSize,
          total: result.total,
          onPageChange: (p) => patch({ page: String(p) }),
          onPageSizeChange: (n) => patch({ size: String(n), page: "1" }),
        }}
      />

      <FormModal
        open={inviteOpen}
        title="Ortak Davet Et"
        description="Yeni bir affiliate ortağı davet edin; davet bağlantısı e-posta ile gider."
        fields={INVITE_FIELDS}
        values={inviteForm}
        errors={inviteErrors}
        onChange={(name, value) => {
          setInviteForm((prev) => ({ ...prev, [name]: value }));
          setInviteErrors((prev) => {
            if (!prev[name]) return prev;
            const next = { ...prev };
            delete next[name];
            return next;
          });
        }}
        onClose={() => setInviteOpen(false)}
        onSubmit={submitInvite}
        submitLabel="Davet Gönder"
      />
    </div>
  );
}
