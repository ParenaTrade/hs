"use client";

import { Pencil, Filter } from "lucide-react";
import { PageHeader } from "@/components/ui/page-header";
import { FilterBar, FilterField, DateInput, NumberInput } from "@/components/ui/filter-bar";
import { Segment } from "@/components/ui/segment";
import { DataTable, type Column } from "@/components/ui/data-table";
import { Badge } from "@/components/ui/badge";
import { useFilters } from "@/hooks/use-filters";
import { formatDateTime, formatTRY } from "@/lib/format";
import type { CorrectionQuery, CorrectionResult, CorrectionRow } from "@/lib/data/corrections";

const DEFAULTS: Record<string, string> = {
  direction: "all",
  from: "",
  to: "",
  min: "",
  max: "",
  page: "1",
  size: "20",
};

const TONES: Record<string, "success" | "warning" | "danger"> = {
  Onaylandı: "success",
  Beklemede: "warning",
  Reddedildi: "danger",
};

export function CorrectionsView({ query, result }: { query: CorrectionQuery; result: CorrectionResult }) {
  const { values, set, apply, reset, patch } = useFilters(DEFAULTS);

  const columns: Column<CorrectionRow>[] = [
    {
      key: "created_at",
      header: "Tarih",
      render: (r) => <span className="whitespace-nowrap">{formatDateTime(r.created_at)}</span>,
    },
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
      key: "direction",
      header: "Yön",
      render: (r) => (
        <Badge tone={r.direction === "Artır" ? "success" : "danger"}>
          {r.direction === "Artır" ? "+" : "−"} {r.direction}
        </Badge>
      ),
    },
    {
      key: "amount",
      header: "Tutar",
      render: (r) => (
        <span className={r.direction === "Artır" ? "text-success" : "text-danger"}>
          {formatTRY(r.amount)}
        </span>
      ),
      align: "right",
    },
    {
      key: "status",
      header: "Durum",
      render: (r) => <Badge tone={TONES[r.status] ?? "neutral"}>{r.status}</Badge>,
    },
    { key: "operator", header: "Operatör", render: (r) => r.operator },
    {
      key: "note",
      header: "Not",
      render: (r) => <span className="text-fg-muted">{r.note}</span>,
    },
    { key: "balance", header: "Bakiye", render: (r) => formatTRY(r.balance), align: "right" },
  ];

  return (
    <div className="space-y-4">
      <PageHeader
        icon={Pencil}
        title="Bakiye Düzeltmeleri"
        count={result.total}
        countLabel="düzeltme"
        description="Operatörler tarafından yapılan manuel bakiye artış ve azaltmaları."
      />

      <div className="max-w-xl">
        <Segment
          value={query.direction ?? "all"}
          onChange={(v) => patch({ direction: v, page: "1" })}
          options={[
            { value: "all", label: `Tümü (${result.counts.all})` },
            { value: "plus", label: `Artır (${result.counts.plus})` },
            { value: "minus", label: `Azalt (${result.counts.minus})` },
          ]}
        />
      </div>

      <form onSubmit={(e) => { e.preventDefault(); apply(); }}>
        <FilterBar onReset={reset}>
          <FilterField label="Başlangıç" className="w-full sm:w-40">
            <DateInput value={values.from} onChange={(v) => set("from", v)} />
          </FilterField>
          <FilterField label="Bitiş" className="w-full sm:w-40">
            <DateInput value={values.to} onChange={(v) => set("to", v)} />
          </FilterField>
          <FilterField label="Min tutar (TRY)" className="w-full sm:w-36">
            <NumberInput value={values.min} onChange={(v) => set("min", v)} placeholder="0" />
          </FilterField>
          <FilterField label="Max tutar (TRY)" className="w-full sm:w-36">
            <NumberInput value={values.max} onChange={(v) => set("max", v)} placeholder="99.999" />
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
        emptyTitle="Düzeltme kaydı bulunamadı"
        emptyHint="Seçili filtrelerle eşleşen düzeltme yok."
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
