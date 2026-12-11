"use client";

import { UserSearch, Filter } from "lucide-react";
import { PageHeader } from "@/components/ui/page-header";
import { FilterBar, FilterField, SearchInput, DateInput } from "@/components/ui/filter-bar";
import { DataTable, type Column } from "@/components/ui/data-table";
import { Badge } from "@/components/ui/badge";
import { useFilters } from "@/hooks/use-filters";
import { formatDate, formatDateTime, formatTRY } from "@/lib/format";
import { CRM_SEGMENTS, type CrmQuery, type CrmResult, type CrmRow } from "@/lib/data/crm";

const DEFAULTS: Record<string, string> = {
  segment: "all",
  from: "",
  to: "",
  q: "",
  page: "1",
  size: "20",
};

export function CrmView({ query, result }: { query: CrmQuery; result: CrmResult }) {
  const { values, set, apply, reset, patch } = useFilters(DEFAULTS);

  const columns: Column<CrmRow>[] = [
    {
      key: "member",
      header: "Üye",
      render: (r) => (
        <span>
          <span className="font-medium text-fg">{r.full_name}</span>
          <span className="ml-1.5 text-[12.5px] text-fg-muted">@{r.username}</span>
        </span>
      ),
    },
    {
      key: "contact",
      header: "İletişim",
      render: (r) => (
        <span className="block text-[12.5px] text-fg-muted">
          <span className="block">{r.email}</span>
          <span className="block">+90 {r.phone}</span>
        </span>
      ),
    },
    { key: "balance", header: "Bakiye", render: (r) => formatTRY(r.balance), align: "right" },
    {
      key: "total_deposit",
      header: "Toplam yatırım",
      render: (r) => (
        <span className={r.total_deposit > 0 ? "font-medium text-fg" : "text-fg-faint"}>
          {formatTRY(r.total_deposit)}
        </span>
      ),
      align: "right",
    },
    {
      key: "last_deposit",
      header: "Son yatırım",
      render: (r) =>
        r.last_deposit ? (
          <span className="whitespace-nowrap">{formatDate(r.last_deposit)}</span>
        ) : (
          <span className="text-fg-faint">—</span>
        ),
    },
    {
      key: "created_at",
      header: "Kayıt",
      render: (r) => <span className="whitespace-nowrap">{formatDate(r.created_at)}</span>,
    },
    {
      key: "last_login_at",
      header: "Son giriş",
      render: (r) =>
        r.last_login_at ? (
          <span className="whitespace-nowrap">{formatDateTime(r.last_login_at)}</span>
        ) : (
          <Badge tone="warning">Hiç giriş yapmadı</Badge>
        ),
    },
    {
      key: "risk",
      header: "Risk",
      render: (r) => (
        <Badge tone={r.risk === "Yüksek" ? "danger" : r.risk === "Düşük" ? "success" : "neutral"}>
          {r.risk}
        </Badge>
      ),
    },
  ];

  return (
    <div className="space-y-4">
      <PageHeader
        icon={UserSearch}
        title="CRM"
        count={result.total}
        countLabel="üye"
        description="Segment bazlı üye kırılımı — yatırım davranışı, doğum günü, pasiflik ve risk."
      />

      {/* Segment sekmeleri */}
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => patch({ segment: "all", page: "1" })}
          className={`rounded-full px-3 py-1.5 text-[13px] font-medium transition-colors ${
            (query.segment ?? "all") === "all"
              ? "bg-primary text-primary-fg"
              : "border border-line bg-surface text-fg-muted hover:text-fg"
          }`}
        >
          Tümü ({result.counts.all ?? 0})
        </button>
        {CRM_SEGMENTS.map((s) => (
          <button
            key={s.value}
            type="button"
            onClick={() => patch({ segment: s.value, page: "1" })}
            className={`rounded-full px-3 py-1.5 text-[13px] font-medium transition-colors ${
              query.segment === s.value
                ? "bg-primary text-primary-fg"
                : "border border-line bg-surface text-fg-muted hover:text-fg"
            }`}
          >
            {s.label} ({result.counts[s.value] ?? 0})
          </button>
        ))}
      </div>

      <form onSubmit={(e) => { e.preventDefault(); apply(); }}>
        <FilterBar onReset={reset}>
          <FilterField label="Kayıt başlangıç" className="w-full sm:w-40">
            <DateInput value={values.from} onChange={(v) => set("from", v)} />
          </FilterField>
          <FilterField label="Kayıt bitiş" className="w-full sm:w-40">
            <DateInput value={values.to} onChange={(v) => set("to", v)} />
          </FilterField>
          <FilterField label="Ara" className="w-full sm:flex-1">
            <SearchInput value={values.q} onChange={(v) => set("q", v)} placeholder="Ad, kullanıcı adı, e-posta, telefon…" />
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
        emptyTitle="Segmentte üye yok"
        emptyHint="Seçili segment ve filtrelerle eşleşen üye bulunamadı."
        pagination={{
          page: query.page,
          pageSize: query.pageSize,
          total: result.total,
          onPageChange: (p) => patch({ page: String(p) }),
          onPageSizeChange: (n) => patch({ size: String(n), page: "1" }),
        }}
      />
    </div>
  );
}
