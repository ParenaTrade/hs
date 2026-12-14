"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { UserPlus, Filter } from "lucide-react";
import { PageHeader } from "@/components/ui/page-header";
import { FilterBar, FilterField, SearchInput, DateInput, SelectInput } from "@/components/ui/filter-bar";
import { Segment } from "@/components/ui/segment";
import { DataTable, type Column } from "@/components/ui/data-table";
import { Badge } from "@/components/ui/badge";
import { Stat } from "@/components/ui/card";
import { useToast } from "@/components/ui/toast";
import { useFilters } from "@/hooks/use-filters";
import { formatDateTime, formatTRY } from "@/lib/format";
import type { ReferralQuery, ReferralResult, ReferralClaim } from "@/lib/data/referrals";

const DEFAULTS: Record<string, string> = {
  status: "all",
  from: "",
  to: "",
  q: "",
  page: "1",
  size: "20",
};

const TONES: Record<string, "warning" | "success" | "danger"> = {
  Beklemede: "warning",
  Onaylandı: "success",
  Reddedildi: "danger",
};

export function ReferralClaimsView({ query, result }: { query: ReferralQuery; result: ReferralResult }) {
  const { values, set, apply, reset, patch } = useFilters(DEFAULTS);
  const toast = useToast();
  const router = useRouter();

  /** Karar verilen taleplerin yerel durumu. */
  const [decisions, setDecisions] = useState<Record<string, ReferralClaim["status"]>>({});

  const decide = async (row: ReferralClaim, status: ReferralClaim["status"]) => {
    try {
      const res = await fetch("/api/admin/referral-claims", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: status === "Onaylandı" ? "approve" : "reject", claimId: row.id }),
      });
      const out = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        error?: string;
        message?: string;
      };
      if (!res.ok || out.error) {
        toast.error(out.error ?? "İşlem başarısız.");
        return;
      }
      setDecisions((prev) => ({ ...prev, [row.id]: status }));
      toast.success(out.message ?? "İşlem tamamlandı.");
      router.refresh();
    } catch {
      toast.error("İşlem sırasında hata oluştu.");
    }
  };

  const columns: Column<ReferralClaim>[] = [
    {
      key: "created_at",
      header: "Tarih",
      render: (r) => <span className="whitespace-nowrap">{formatDateTime(r.created_at)}</span>,
    },
    {
      key: "referrer",
      header: "Davet eden",
      render: (r) => (
        <a href="#" className="font-medium text-primary hover:underline">
          @{r.referrer}
        </a>
      ),
    },
    {
      key: "username",
      header: "Davet edilen",
      render: (r) => (
        <a href="#" className="font-medium text-primary hover:underline">
          @{r.username}
        </a>
      ),
    },
    {
      key: "reward",
      header: "Ödül",
      render: (r) => <span className="font-medium tabular-nums text-fg">{formatTRY(r.reward)}</span>,
      align: "right",
    },
    {
      key: "wagering_required",
      header: "Çevrim",
      render: (r) => <span className="text-fg-secondary">{formatTRY(r.wagering_required)}</span>,
      align: "right",
    },
    {
      key: "status",
      header: "Durum",
      render: (r) => {
        const status = decisions[r.id] ?? r.status;
        return <Badge tone={TONES[status]}>{status}</Badge>;
      },
    },
    { key: "note", header: "Not", render: (r) => <span className="text-fg-muted">{r.note}</span> },
    {
      key: "actions",
      header: "",
      render: (r) => {
        const status = decisions[r.id] ?? r.status;
        if (status !== "Beklemede") {
          return <span className="text-[12.5px] text-fg-faint">—</span>;
        }
        return (
          <span className="flex items-center justify-end gap-1">
            <button
              type="button"
              onClick={() => decide(r, "Onaylandı")}
              className="rounded-md bg-primary-soft px-2 py-1 text-[12.5px] font-medium text-primary hover:bg-primary/15"
            >
              Onayla
            </button>
            <button
              type="button"
              onClick={() => decide(r, "Reddedildi")}
              className="rounded-md px-2 py-1 text-[12.5px] font-medium text-fg-muted hover:bg-fill-1"
            >
              Reddet
            </button>
          </span>
        );
      },
    },
  ];

  return (
    <div className="space-y-4">
      <PageHeader
        icon={UserPlus}
        title="Referans Talepleri"
        count={result.total}
        countLabel="talep"
        description="Davet ödülleri — onay, ret ve çevrim durumu takibi."
      />

      <div className="grid gap-3 grid-cols-2 sm:grid-cols-4">
        <Stat label="Bekleyen" value={result.counts.pending} />
        <Stat label="Onaylanan" value={result.counts.approved} />
        <Stat label="Reddedilen" value={result.counts.rejected} />
        <Stat label="Bekleyen tutar" value={formatTRY(result.totals.pending_amount)} />
      </div>

      <div className="max-w-xl">
        <Segment
          value={query.status ?? "all"}
          onChange={(v) => patch({ status: v, page: "1" })}
          options={[
            { value: "all", label: `Tümü (${result.counts.all})` },
            { value: "Beklemede", label: `Beklemede (${result.counts.pending})` },
            { value: "Onaylandı", label: `Onaylandı (${result.counts.approved})` },
            { value: "Reddedildi", label: `Reddedildi (${result.counts.rejected})` },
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
          <FilterField label="Ara" className="w-full sm:flex-1">
            <SearchInput value={values.q} onChange={(v) => set("q", v)} placeholder="Üye, davet eden…" />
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
        emptyTitle="Talep bulunamadı"
        emptyHint="Seçili filtrelerle eşleşen referans talebi yok."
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
