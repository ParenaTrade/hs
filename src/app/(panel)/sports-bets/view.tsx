"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Trophy, Filter } from "lucide-react";
import { ExportActions } from "@/components/ui/export-actions";
import { PageHeader } from "@/components/ui/page-header";
import { FilterBar, FilterField, SearchInput, DateInput, SelectInput } from "@/components/ui/filter-bar";
import { Segment } from "@/components/ui/segment";
import { DataTable, type Column } from "@/components/ui/data-table";
import { Badge } from "@/components/ui/badge";
import { Stat } from "@/components/ui/card";
import { useToast } from "@/components/ui/toast";
import { useFilters } from "@/hooks/use-filters";
import { formatDateTime, formatTRY } from "@/lib/format";
import type { SportBetQuery, SportBetResult, SportBet } from "@/lib/data/sports";

const DEFAULTS: Record<string, string> = {
  status: "all",
  league: "all",
  from: "",
  to: "",
  q: "",
  page: "1",
  size: "20",
};

const TONES: Record<string, "warning" | "success" | "danger" | "neutral"> = {
  Beklemede: "warning",
  Kazandı: "success",
  Kaybetti: "danger",
  İptal: "neutral",
};

const LEAGUE_OPTIONS = [
  "Süper Lig", "Premier Lig", "La Liga", "Serie A", "Bundesliga",
  "Ligue 1", "Şampiyonlar Ligi", "EuroLeague", "NBA", "ATP Tour",
];

export function SportsBetsView({ query, result }: { query: SportBetQuery; result: SportBetResult }) {
  const { values, set, apply, reset, patch } = useFilters(DEFAULTS);
  const toast = useToast();
  const router = useRouter();

  /** Sonuçlandırılan kuponların yerel durumu (yenilemeye kadar). */
  const [done, setDone] = useState<Record<string, SportBet["status"]>>({});

  /** Kuponu sonuçlandır — kazandı/kaybetti/iptal (iade). */
  const settle = async (row: SportBet, res: "won" | "lost" | "cancelled") => {
    try {
      const r = await fetch("/api/admin/sports-bets", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "settle", betId: row.id, result: res }),
      });
      const out = (await r.json().catch(() => ({}))) as {
        ok?: boolean;
        error?: string;
        message?: string;
      };
      if (!r.ok || out.error) {
        toast.error(out.error ?? "Sonuçlandırma başarısız.");
        return;
      }
      setDone((p) => ({
        ...p,
        [row.id]: res === "won" ? "Kazandı" : res === "lost" ? "Kaybetti" : "İptal",
      }));
      toast.success(out.message ?? "Kupon sonuçlandırıldı.");
      router.refresh();
    } catch {
      toast.error("İşlem sırasında hata oluştu.");
    }
  };

  const columns: Column<SportBet>[] = [
    {
      key: "created_at",
      header: "Tarih",
      render: (r) => <span className="whitespace-nowrap">{formatDateTime(r.created_at)}</span>,
    },
    {
      key: "username",
      header: "Üye",
      render: (r) => (
        <a href="#" className="font-medium text-primary hover:underline">
          @{r.username}
        </a>
      ),
    },
    {
      key: "match",
      header: "Maç",
      render: (r) => (
        <span>
          <span className="font-medium text-fg">{r.match}</span>
          <span className="ml-1.5 text-[12px] text-fg-faint">{r.league}</span>
        </span>
      ),
    },
    {
      key: "market",
      header: "Piyasa",
      render: (r) => (
        <span className="text-[12.5px] text-fg-secondary">
          {r.market} · <span className="text-fg">{r.selection}</span>
        </span>
      ),
    },
    { key: "odds", header: "Oran", render: (r) => <span className="tabular-nums">{r.odds.toFixed(2)}</span>, align: "right" },
    { key: "stake", header: "Tutar", render: (r) => formatTRY(r.stake), align: "right" },
    {
      key: "potential",
      header: "Potansiyel",
      render: (r) => <span className="tabular-nums text-fg-secondary">{formatTRY(r.potential)}</span>,
      align: "right",
    },
    {
      key: "status",
      header: "Durum",
      render: (r) => {
        const st = done[r.id] ?? r.status;
        return <Badge tone={TONES[st]}>{st}</Badge>;
      },
    },
    {
      key: "settle_at",
      header: "Kapanış",
      render: (r) =>
        r.settle_at ? (
          <span className="whitespace-nowrap text-[12.5px] text-fg-muted">{formatDateTime(r.settle_at)}</span>
        ) : (
          <span className="text-fg-faint">—</span>
        ),
    },
    {
      key: "actions",
      header: "İşlem",
      render: (r) => {
        const st = done[r.id] ?? r.status;
        if (st !== "Beklemede") return <span className="text-fg-faint">—</span>;
        return (
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => settle(r, "won")}
              className="rounded-md bg-success/15 px-2 py-1 text-[11.5px] font-bold text-success transition-colors hover:bg-success/25"
              title="Kazandı — ödemesi üye bakiyesine eklenir"
            >
              Kazandı
            </button>
            <button
              type="button"
              onClick={() => settle(r, "lost")}
              className="rounded-md bg-danger/15 px-2 py-1 text-[11.5px] font-bold text-danger transition-colors hover:bg-danger/25"
              title="Kaybetti — bakiye hareketi yok"
            >
              Kaybetti
            </button>
            <button
              type="button"
              onClick={() => settle(r, "cancelled")}
              className="rounded-md bg-surface-2 px-2 py-1 text-[11.5px] font-bold text-fg-secondary transition-colors hover:bg-line"
              title="İptal — bahis iadesi üye bakiyesine eklenir"
            >
              İptal
            </button>
          </div>
        );
      },
    },
  ];

  return (
    <div className="space-y-4">
      <PageHeader
        icon={Trophy}
        title="Spor Bahisleri"
        count={result.total}
        countLabel="kupon"
        description="Spor bahisleri — piyasa, oran, tutar ve sonuç durumu."
        action={<ExportActions scope="spor bahisleri" formats={["excel"]} />}
      />

      <div className="grid gap-3 grid-cols-2 sm:grid-cols-4">
        <Stat label="Toplam tutar" value={formatTRY(result.totals.stake)} />
        <Stat label="Ödenen kazanç" value={formatTRY(result.totals.payout)} />
        <Stat label="Bekleyen" value={result.counts.pending} />
        <Stat label="Kazanan" value={result.counts.won} />
      </div>

      <div className="max-w-2xl">
        <Segment
          value={query.status ?? "all"}
          onChange={(v) => patch({ status: v, page: "1" })}
          options={[
            { value: "all", label: `Tümü (${result.counts.all})` },
            { value: "Beklemede", label: `Beklemede (${result.counts.pending})` },
            { value: "Kazandı", label: `Kazandı (${result.counts.won})` },
            { value: "Kaybetti", label: `Kaybetti (${result.counts.lost})` },
          ]}
        />
      </div>

      <form onSubmit={(e) => { e.preventDefault(); apply(); }}>
        <FilterBar onReset={reset}>
          <FilterField label="Lig" className="w-full sm:w-48">
            <SelectInput
              value={values.league}
              onChange={(v) => set("league", v)}
              options={[
                { value: "all", label: "Tüm ligler" },
                ...LEAGUE_OPTIONS.map((l) => ({ value: l, label: l })),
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
            <SearchInput value={values.q} onChange={(v) => set("q", v)} placeholder="Üye, maç, lig…" />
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
        emptyTitle="Bahis bulunamadı"
        emptyHint="Seçili filtrelerle eşleşen kupon yok."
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
