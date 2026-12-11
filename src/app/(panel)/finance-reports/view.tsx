"use client";

import { BarChart3, Filter } from "lucide-react";
import { DownloadButton } from "@/components/ui/export-actions";
import { PageHeader } from "@/components/ui/page-header";
import { FilterBar, FilterField, DateInput } from "@/components/ui/filter-bar";
import { DataTable, type Column } from "@/components/ui/data-table";
import { Stat } from "@/components/ui/card";
import { useFilters } from "@/hooks/use-filters";
import { formatDate, formatTRY } from "@/lib/format";
import type { FinanceReportQuery, FinanceReportResult, DailyReport } from "@/lib/data/finance-reports";

const DEFAULTS: Record<string, string> = {
  from: "",
  to: "",
  page: "1",
  size: "20",
};

export function FinanceReportsView({ query, result }: { query: FinanceReportQuery; result: FinanceReportResult }) {
  const { values, set, apply, reset, patch } = useFilters(DEFAULTS);

  const columns: Column<DailyReport>[] = [
    {
      key: "date",
      header: "Tarih",
      render: (r) => <span className="whitespace-nowrap font-medium text-fg">{formatDate(r.date)}</span>,
    },
    {
      key: "deposit",
      header: "Yatırım",
      render: (r) => (
        <span className="whitespace-nowrap tabular-nums text-fg">
          {formatTRY(r.deposit_amount)}
          <span className="ml-1 text-[11.5px] text-fg-faint">({r.deposit_count})</span>
        </span>
      ),
      align: "right",
    },
    {
      key: "withdrawal",
      header: "Çekim",
      render: (r) => (
        <span className="whitespace-nowrap tabular-nums text-danger">
          {formatTRY(r.withdrawal_amount)}
          <span className="ml-1 text-[11.5px] text-fg-faint">({r.withdrawal_count})</span>
        </span>
      ),
      align: "right",
    },
    {
      key: "bonus_cost",
      header: "Bonus maliyeti",
      render: (r) => <span className="whitespace-nowrap tabular-nums text-fg-secondary">{formatTRY(r.bonus_cost)}</span>,
      align: "right",
    },
    {
      key: "casino_ggr",
      header: "Casino GGR",
      render: (r) => <span className="whitespace-nowrap tabular-nums text-success">{formatTRY(r.casino_ggr)}</span>,
      align: "right",
    },
    {
      key: "sport_ggr",
      header: "Spor GGR",
      render: (r) => <span className="whitespace-nowrap tabular-nums text-success">{formatTRY(r.sport_ggr)}</span>,
      align: "right",
    },
    {
      key: "net",
      header: "Net",
      render: (r) => (
        <span
          className={`whitespace-nowrap font-semibold tabular-nums ${r.net >= 0 ? "text-success" : "text-danger"}`}
        >
          {formatTRY(r.net)}
        </span>
      ),
      align: "right",
    },
  ];

  return (
    <div className="space-y-4">
      <PageHeader
        icon={BarChart3}
        title="Finans Raporları"
        count={result.total}
        countLabel="gün"
        description="Günlük finansal özet — yatırım, çekim, bonus maliyeti ve GGR."
        action={<DownloadButton label="Rapor İndir" scope="finans raporu" />}
      />

      <div className="grid gap-3 grid-cols-2 sm:grid-cols-3 lg:grid-cols-6">
        <Stat label="Toplam yatırım" value={formatTRY(result.totals.deposit)} sub={`${result.totals.deposit_count.toLocaleString("tr-TR")} işlem`} />
        <Stat label="Toplam çekim" value={formatTRY(result.totals.withdrawal)} sub={`${result.totals.withdrawal_count.toLocaleString("tr-TR")} işlem`} />
        <Stat label="Bonus maliyeti" value={formatTRY(result.totals.bonus)} />
        <Stat label="Casino GGR" value={formatTRY(result.totals.casino_ggr)} />
        <Stat label="Spor GGR" value={formatTRY(result.totals.sport_ggr)} />
        <Stat label="Net" value={formatTRY(result.totals.net)} />
      </div>

      <form onSubmit={(e) => { e.preventDefault(); apply(); }}>
        <FilterBar onReset={reset}>
          <FilterField label="Başlangıç" className="w-full sm:w-44">
            <DateInput value={values.from} onChange={(v) => set("from", v)} />
          </FilterField>
          <FilterField label="Bitiş" className="w-full sm:w-44">
            <DateInput value={values.to} onChange={(v) => set("to", v)} />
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
        emptyTitle="Rapor bulunamadı"
        emptyHint="Seçili tarih aralığında kayıt yok."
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
