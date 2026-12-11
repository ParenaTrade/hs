"use client";

import { Spade, Filter } from "lucide-react";
import { PageHeader } from "@/components/ui/page-header";
import { ExportActions } from "@/components/ui/export-actions";
import { FilterBar, FilterField, SearchInput, DateInput, SelectInput } from "@/components/ui/filter-bar";
import { Segment } from "@/components/ui/segment";
import { DataTable, type Column } from "@/components/ui/data-table";
import { Badge } from "@/components/ui/badge";
import { Stat } from "@/components/ui/card";
import { useFilters } from "@/hooks/use-filters";
import { formatDateTime, formatTRY } from "@/lib/format";
import type { PragmaticQuery, PragmaticResult, PragmaticGame } from "@/lib/data/pragmatic";

const DEFAULTS: Record<string, string> = {
  status: "all",
  category: "all",
  from: "",
  to: "",
  q: "",
  page: "1",
  size: "20",
};

const STATUS_TONES: Record<string, "success" | "neutral" | "warning"> = {
  Aktif: "success",
  Pasif: "neutral",
  Bakım: "warning",
};

const VOL_TONES: Record<string, "success" | "warning" | "danger"> = {
  Düşük: "success",
  Orta: "warning",
  Yüksek: "danger",
};

export function PragmaticView({ query, result }: { query: PragmaticQuery; result: PragmaticResult }) {
  const { values, set, apply, reset, patch } = useFilters(DEFAULTS);

  const columns: Column<PragmaticGame>[] = [
    { key: "name", header: "Oyun", render: (r) => <span className="font-medium text-fg">{r.name}</span> },
    { key: "category", header: "Kategori", render: (r) => <Badge>{r.category}</Badge> },
    { key: "rtp", header: "RTP", render: (r) => <span className="tabular-nums">%{r.rtp.toFixed(2)}</span>, align: "right" },
    {
      key: "volatility",
      header: "Volatilite",
      render: (r) => <Badge tone={VOL_TONES[r.volatility]}>{r.volatility}</Badge>,
    },
    {
      key: "max_win",
      header: "Max kazanç",
      render: (r) => <span className="tabular-nums">{r.max_win.toLocaleString("tr-TR")}x</span>,
      align: "right",
    },
    { key: "rounds", header: "Tur", render: (r) => r.rounds.toLocaleString("tr-TR"), align: "right" },
    { key: "turnover", header: "Ciro", render: (r) => formatTRY(r.turnover), align: "right" },
    { key: "ggr", header: "GGR", render: (r) => <span className="text-success">{formatTRY(r.ggr)}</span>, align: "right" },
    {
      key: "last_round_at",
      header: "Son tur",
      render: (r) => <span className="whitespace-nowrap">{formatDateTime(r.last_round_at)}</span>,
    },
    {
      key: "status",
      header: "Durum",
      render: (r) => <Badge tone={STATUS_TONES[r.status]}>{r.status}</Badge>,
    },
  ];

  return (
    <div className="space-y-4">
      <PageHeader
        icon={Spade}
        title="Pragmatic Play"
        count={result.total}
        countLabel="oyun"
        description="Pragmatic Play oyunları — RTP, volatilite, ciro ve GGR kırılımı."
        action={<ExportActions scope="pragmatic oyunları" formats={["excel"]} />}
      />

      <div className="grid gap-3 grid-cols-2 sm:grid-cols-4">
        <Stat label="Toplam tur" value={result.totals.rounds.toLocaleString("tr-TR")} />
        <Stat label="Toplam ciro" value={formatTRY(result.totals.turnover)} />
        <Stat label="GGR" value={formatTRY(result.totals.ggr)} />
        <Stat label="Aktif oyun" value={`${result.counts.active} / ${result.counts.all}`} />
      </div>

      <div className="max-w-xl">
        <Segment
          value={query.status ?? "all"}
          onChange={(v) => patch({ status: v, page: "1" })}
          options={[
            { value: "all", label: `Tümü (${result.counts.all})` },
            { value: "Aktif", label: `Aktif (${result.counts.active})` },
            { value: "Bakım", label: `Bakım (${result.counts.maintenance})` },
            { value: "Pasif", label: `Pasif (${result.counts.passive})` },
          ]}
        />
      </div>

      <form onSubmit={(e) => { e.preventDefault(); apply(); }}>
        <FilterBar onReset={reset}>
          <FilterField label="Kategori" className="w-full sm:w-48">
            <SelectInput
              value={values.category}
              onChange={(v) => set("category", v)}
              options={[
                { value: "all", label: "Tüm kategoriler" },
                { value: "Slot", label: "Slot" },
                { value: "Canlı Casino", label: "Canlı Casino" },
                { value: "Masa Oyunları", label: "Masa Oyunları" },
                { value: "Jackpot", label: "Jackpot" },
                { value: "Drop & Win", label: "Drop & Win" },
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
            <SearchInput value={values.q} onChange={(v) => set("q", v)} placeholder="Oyun adı…" />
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
        emptyTitle="Oyun bulunamadı"
        emptyHint="Seçili filtrelerle eşleşen oyun yok."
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
