"use client";

import { KeyRound, Filter } from "lucide-react";
import { PageHeader } from "@/components/ui/page-header";
import { FilterBar, FilterField, SearchInput, DateInput, SelectInput } from "@/components/ui/filter-bar";
import { DataTable, type Column } from "@/components/ui/data-table";
import { Badge } from "@/components/ui/badge";
import { useFilters } from "@/hooks/use-filters";
import { formatDateTime } from "@/lib/format";
import { CODE_PURPOSES, type CodeQuery, type CodeResult, type CodeRow } from "@/lib/data/codes";

const DEFAULTS: Record<string, string> = {
  purpose: "all",
  from: "",
  to: "",
  q: "",
  page: "1",
  size: "20",
};

const TONES: Record<string, "success" | "warning" | "neutral"> = {
  Kullanıldı: "success",
  Beklemede: "warning",
  "Süresi doldu": "neutral",
};

export function CodesView({ query, result }: { query: CodeQuery; result: CodeResult }) {
  const { values, set, apply, reset, patch } = useFilters(DEFAULTS);

  const columns: Column<CodeRow>[] = [
    {
      key: "created_at",
      header: "Oluşturulma",
      render: (r) => <span className="whitespace-nowrap">{formatDateTime(r.created_at)}</span>,
    },
    {
      key: "contact",
      header: "İletişim",
      render: (r) => <span className="font-medium text-fg">{r.contact}</span>,
    },
    {
      key: "code",
      header: "Kod",
      render: (r) => (
        <span className="rounded-md bg-sunken px-2 py-1 font-mono text-[13px] tracking-[0.2em] text-fg">
          {r.code}
        </span>
      ),
    },
    { key: "purpose", header: "Amaç", render: (r) => <Badge>{r.purpose}</Badge> },
    {
      key: "ip",
      header: "IP",
      render: (r) => <span className="font-mono text-[12.5px] text-fg-secondary">{r.ip}</span>,
    },
    {
      key: "status",
      header: "Durum",
      render: (r) => <Badge tone={TONES[r.status] ?? "neutral"}>{r.status}</Badge>,
    },
  ];

  return (
    <div className="space-y-4">
      <PageHeader
        icon={KeyRound}
        title="Onay Kodları"
        count={result.total}
        countLabel="kod"
        description="SMS/e-posta doğrulama kodları — amaç, IP ve kullanım durumu."
      />

      <form onSubmit={(e) => { e.preventDefault(); apply(); }}>
        <FilterBar onReset={reset}>
          <FilterField label="Amaç" className="w-full sm:w-52">
            <SelectInput
              value={values.purpose}
              onChange={(v) => set("purpose", v)}
              options={[
                { value: "all", label: "Tüm amaçlar" },
                ...CODE_PURPOSES.map((p) => ({ value: p, label: p })),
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
            <SearchInput value={values.q} onChange={(v) => set("q", v)} placeholder="İletişim, kod, IP…" />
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
        emptyTitle="Onay kodu bulunamadı"
        emptyHint="Seçili filtrelerle eşleşen kod kaydı yok."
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
