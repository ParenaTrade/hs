"use client";

import { Gamepad2, Filter, Download } from "lucide-react";
import { PageHeader } from "@/components/ui/page-header";
import { FilterBar, FilterField, SearchInput } from "@/components/ui/filter-bar";
import { Segment } from "@/components/ui/segment";
import { DataTable, type Column } from "@/components/ui/data-table";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/components/ui/toast";
import { exportScope } from "@/components/ui/export-actions";
import { useFilters } from "@/hooks/use-filters";
import { formatDateTime, formatRelative, formatTRY } from "@/lib/format";
import type { LiveQuery, LiveResult, LivePlayer } from "@/lib/data/live-players";

const DEFAULTS: Record<string, string> = {
  range: "1h",
  q: "",
  page: "1",
  size: "20",
};

export function LivePlayersView({ query, result }: { query: LiveQuery; result: LiveResult }) {
  const { values, set, apply, reset, patch } = useFilters(DEFAULTS);
  const toast = useToast();

  const columns: Column<LivePlayer>[] = [
    {
      key: "status",
      header: "Durum",
      render: (r) => (
        <Badge tone={r.status === "Oyunda" ? "success" : "warning"}>
          <span className={`size-1.5 rounded-full ${r.status === "Oyunda" ? "bg-success" : "bg-warning"}`} />
          {r.status}
        </Badge>
      ),
    },
    {
      key: "username",
      header: "Kullanıcı",
      render: (r) => (
        <span>
          <a href={`/users/${r.id}`} className="font-medium text-primary hover:underline">
            @{r.username}
          </a>
          <span className="ml-1.5 text-[12.5px] text-fg-muted">{r.full_name}</span>
        </span>
      ),
    },
    {
      key: "last_game",
      header: "Son Oyun",
      render: (r) => (
        <span>
          <span className="text-fg">{r.last_game}</span>
          <span className="ml-1.5 text-[12px] text-fg-faint">{r.provider}</span>
        </span>
      ),
    },
    { key: "stake", header: "Bahis", render: (r) => formatTRY(r.stake), align: "right" },
    { key: "total_stake", header: "Toplam Bahis", render: (r) => formatTRY(r.total_stake), align: "right" },
    {
      key: "total_win",
      header: "Toplam Kazanç",
      render: (r) => formatTRY(r.total_win),
      align: "right",
    },
    { key: "balance", header: "Bakiye", render: (r) => formatTRY(r.balance), align: "right" },
    {
      key: "last_activity",
      header: "Son Aktivite",
      render: (r) => <span className="whitespace-nowrap">{formatRelative(r.last_activity)}</span>,
    },
  ];

  return (
    <div className="space-y-4">
      <PageHeader
        icon={Gamepad2}
        title="Oyundakiler"
        count={result.total}
        countLabel="oyuncu"
        description="Seçili zaman aralığında oyun oynayan üyeler ve anlık durumları."
      />

      <div className="max-w-lg">
        <Segment
          value={query.range ?? "1h"}
          onChange={(v) => patch({ range: v, page: "1" })}
          options={[
            { value: "15m", label: "15 dk" },
            { value: "30m", label: "30 dk" },
            { value: "1h", label: "1 saat" },
            { value: "24h", label: "24 saat" },
          ]}
        />
      </div>

      <form onSubmit={(e) => { e.preventDefault(); apply(); }}>
        <FilterBar onReset={reset}>
          <FilterField label="Ara" className="w-full sm:flex-1">
            <SearchInput value={values.q} onChange={(v) => set("q", v)} placeholder="Kullanıcı, oyun, sağlayıcı…" />
          </FilterField>
          <FilterField label=" " className="self-end">
            <button
              type="submit"
              className="inline-flex h-10 items-center gap-1.5 rounded-lg bg-primary px-4 text-sm font-medium text-primary-fg transition-colors hover:bg-primary-hover"
            >
              <Filter className="size-4" /> Filtrele
            </button>
          </FilterField>
          <FilterField label=" " className="self-end">
            <button
              type="button"
              onClick={() => {
                if (exportScope("oyundakiler", "excel")) toast.success("Oyundakiler listesi Excel olarak indirildi.");
                else toast.error("İndirilecek tablo bulunamadı.");
              }}
              className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-line bg-surface px-3 text-sm font-medium text-fg-secondary transition-colors hover:bg-fill-1"
            >
              <Download className="size-4" /> Excel&apos;e Aktar
            </button>
          </FilterField>
        </FilterBar>
      </form>

      <DataTable
        columns={columns}
        rows={result.rows}
        rowKey={(r) => r.id}
        emptyTitle="Oyunda üye yok"
        emptyHint="Seçili zaman aralığında oyun oynayan üye bulunamadı."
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
