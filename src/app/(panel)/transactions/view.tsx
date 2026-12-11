"use client";

import { BookOpen, Filter } from "lucide-react";
import { PageHeader } from "@/components/ui/page-header";
import { FilterBar, FilterField, SearchInput, DateInput, SelectInput } from "@/components/ui/filter-bar";
import { DataTable, type Column } from "@/components/ui/data-table";
import { Badge } from "@/components/ui/badge";
import { Stat } from "@/components/ui/card";
import { ExportActions } from "@/components/ui/export-actions";
import { useFilters } from "@/hooks/use-filters";
import { formatDateTime, formatTRY } from "@/lib/format";
import type { LedgerQuery, LedgerResult, LedgerRow } from "@/lib/data/ledger";

const DEFAULTS: Record<string, string> = {
  from: "",
  to: "",
  status: "all",
  kind: "all",
  method: "all",
  q: "",
  page: "1",
  size: "20",
};

const TONES: Record<string, "success" | "warning" | "danger"> = {
  Onaylandı: "success",
  Beklemede: "warning",
  Reddedildi: "danger",
};

export function LedgerView({ query, result }: { query: LedgerQuery; result: LedgerResult }) {
  const { values, set, apply, reset, patch } = useFilters(DEFAULTS);

  const columns: Column<LedgerRow>[] = [
    {
      key: "created_at",
      header: "Tarih",
      render: (r) => <span className="whitespace-nowrap">{formatDateTime(r.created_at)}</span>,
    },
    { key: "kind", header: "Tür", render: (r) => <Badge>{r.kind}</Badge> },
    {
      key: "status",
      header: "Durum",
      render: (r) => <Badge tone={TONES[r.status] ?? "neutral"}>{r.status}</Badge>,
    },
    {
      key: "username",
      header: "Kullanıcı",
      render: (r) => (
        <a href="#" className="font-medium text-primary hover:underline">
          @{r.username}
        </a>
      ),
    },
    {
      key: "amount",
      header: "Tutar",
      render: (r) => (
        <span className={r.kind === "Çekim" ? "text-danger" : "text-fg"}>{formatTRY(r.amount)}</span>
      ),
      align: "right",
    },
    { key: "method", header: "Yöntem", render: (r) => r.method },
    {
      key: "reference",
      header: "Talep / referans",
      render: (r) => <span className="font-mono text-[12.5px] text-fg-muted">{r.reference}</span>,
    },
    { key: "balance", header: "Bakiye", render: (r) => formatTRY(r.balance), align: "right" },
    {
      key: "note",
      header: "Not",
      render: (r) => <span className="text-fg-muted">{r.note || "—"}</span>,
    },
  ];

  return (
    <div className="space-y-4">
      <PageHeader
        icon={BookOpen}
        title="İşlem Defteri"
        count={result.total}
        countLabel="hareket"
        description="Tüm finansal hareketlerin tek kayıt defteri — yatırım, çekim, düzeltme ve bonus."
        action={<ExportActions scope="işlem defteri" />}
      />

      <div className="grid gap-3 grid-cols-2 sm:grid-cols-4">
        <Stat label="Yatırım (onaylı)" value={formatTRY(result.totals.deposit)} />
        <Stat label="Çekim (onaylı)" value={formatTRY(result.totals.withdrawal)} />
        <Stat label="Düzeltme" value={formatTRY(result.totals.correction)} />
        <Stat label="Bonus" value={formatTRY(result.totals.bonus)} />
      </div>

      <form onSubmit={(e) => { e.preventDefault(); apply(); }}>
        <FilterBar onReset={reset}>
          <FilterField label="Başlangıç" className="w-full sm:w-40">
            <DateInput value={values.from} onChange={(v) => set("from", v)} />
          </FilterField>
          <FilterField label="Bitiş" className="w-full sm:w-40">
            <DateInput value={values.to} onChange={(v) => set("to", v)} />
          </FilterField>
          <FilterField label="Durum" className="w-full sm:w-40">
            <SelectInput
              value={values.status}
              onChange={(v) => set("status", v)}
              options={[
                { value: "all", label: "Tümü" },
                { value: "Onaylandı", label: "Onaylandı" },
                { value: "Beklemede", label: "Beklemede" },
                { value: "Reddedildi", label: "Reddedildi" },
              ]}
            />
          </FilterField>
          <FilterField label="Tür" className="w-full sm:w-44">
            <SelectInput
              value={values.kind}
              onChange={(v) => set("kind", v)}
              options={[
                { value: "all", label: "Tür (hiçbiri seçili değilse tümü)" },
                { value: "Yatırım", label: "Yatırım" },
                { value: "Çekim", label: "Çekim" },
                { value: "Düzeltme", label: "Düzeltme" },
                { value: "Bonus", label: "Bonus" },
              ]}
            />
          </FilterField>
          <FilterField label="Yöntem" className="w-full sm:w-44">
            <SelectInput
              value={values.method}
              onChange={(v) => set("method", v)}
              options={[
                { value: "all", label: "Tümü" },
                { value: "Banka Havalesi", label: "Banka Havalesi" },
                { value: "USDT (TRON)", label: "USDT (TRON)" },
                { value: "Papara", label: "Papara" },
                { value: "Kredi Kartı", label: "Kredi Kartı" },
              ]}
            />
          </FilterField>
          <FilterField label="Ara" className="w-full sm:flex-1">
            <SearchInput value={values.q} onChange={(v) => set("q", v)} placeholder="Kullanıcı, referans, not…" />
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
        emptyTitle="Hareket bulunamadı"
        emptyHint="Seçili filtrelerle eşleşen kayıt yok."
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
