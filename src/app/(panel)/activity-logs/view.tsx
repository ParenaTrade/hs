"use client";

import { ScrollText, Filter } from "lucide-react";
import { PageHeader } from "@/components/ui/page-header";
import { ExportActions } from "@/components/ui/export-actions";
import { FilterBar, FilterField, SearchInput, DateInput, SelectInput } from "@/components/ui/filter-bar";
import { DataTable, type Column } from "@/components/ui/data-table";
import { Badge } from "@/components/ui/badge";
import { useFilters } from "@/hooks/use-filters";
import { formatDateTime } from "@/lib/format";
import type { ActivityQuery, ActivityResult, ActivityRow } from "@/lib/data/activity";

const DEFAULTS: Record<string, string> = {
  action: "all",
  operator: "all",
  from: "",
  to: "",
  q: "",
  page: "1",
  size: "20",
};

const ACTION_TONES: Record<string, "info" | "success" | "danger" | "warning"> = {
  login: "info",
  logout: "info",
  "deposit.approve": "success",
  "withdrawal.approve": "success",
  "withdrawal.reject": "danger",
  "member.ban": "danger",
  "kyc.reject": "danger",
  "balance.correct": "warning",
};

export function ActivityView({ query, result }: { query: ActivityQuery; result: ActivityResult }) {
  const { values, set, apply, reset, patch } = useFilters(DEFAULTS);

  const columns: Column<ActivityRow>[] = [
    {
      key: "created_at",
      header: "Zaman",
      render: (r) => <span className="whitespace-nowrap">{formatDateTime(r.created_at)}</span>,
    },
    {
      key: "operator",
      header: "Operatör",
      render: (r) => (
        <span>
          <span className="font-medium text-fg">{r.operator}</span>
          <span className="ml-1.5 text-[12px] text-fg-muted">{r.role}</span>
        </span>
      ),
    },
    {
      key: "action",
      header: "İşlem",
      render: (r) => (
        <Badge tone={ACTION_TONES[r.action] ?? "neutral"}>{r.action}</Badge>
      ),
    },
    {
      key: "entity",
      header: "Nesne",
      render: (r) => (
        <span className="text-[12.5px] text-fg-secondary">
          {r.entity}
          <span className="ml-1 font-mono text-fg-muted">{r.entity_id}</span>
        </span>
      ),
    },
    {
      key: "detail",
      header: "Açıklama",
      render: (r) => <span className="block max-w-[320px] truncate text-fg-secondary">{r.detail}</span>,
    },
    {
      key: "ip",
      header: "IP",
      render: (r) => <span className="font-mono text-[12.5px] text-fg-secondary">{r.ip}</span>,
    },
  ];

  return (
    <div className="space-y-4">
      <PageHeader
        icon={ScrollText}
        title="Aktivite Kayıtları"
        count={result.total}
        countLabel="kayıt"
        description="Tüm operatör işlemlerinin denetim izi — kim, ne zaman, ne yaptı."
        action={<ExportActions scope="aktivite kayıtları" formats={["csv"]} />}
      />

      <form onSubmit={(e) => { e.preventDefault(); apply(); }}>
        <FilterBar onReset={reset}>
          <FilterField label="İşlem" className="w-full sm:w-56">
            <SelectInput
              value={values.action}
              onChange={(v) => set("action", v)}
              options={[
                { value: "all", label: "Tüm işlemler" },
                ...result.actions.map((a) => ({ value: a, label: a })),
              ]}
            />
          </FilterField>
          <FilterField label="Operatör" className="w-full sm:w-48">
            <SelectInput
              value={values.operator}
              onChange={(v) => set("operator", v)}
              options={[
                { value: "all", label: "Tüm operatörler" },
                ...result.operators.map((o) => ({ value: o, label: o })),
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
            <SearchInput value={values.q} onChange={(v) => set("q", v)} placeholder="Operatör, nesne, IP…" />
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
        emptyTitle="Kayıt bulunamadı"
        emptyHint="Seçili filtrelerle eşleşen aktivite kaydı yok."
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
