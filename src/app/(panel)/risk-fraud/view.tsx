"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ShieldAlert, Filter } from "lucide-react";
import { PageHeader } from "@/components/ui/page-header";
import { FilterBar, FilterField, SearchInput, DateInput, SelectInput } from "@/components/ui/filter-bar";
import { Segment } from "@/components/ui/segment";
import { DataTable, type Column } from "@/components/ui/data-table";
import { Badge } from "@/components/ui/badge";
import { Modal } from "@/components/ui/modal";
import { DetailRows } from "@/components/ui/form-modal";
import { useToast } from "@/components/ui/toast";
import { useFilters } from "@/hooks/use-filters";
import { formatDateTime } from "@/lib/format";
import type { RiskQuery, RiskResult, RiskAlert } from "@/lib/data/risk";

const DEFAULTS: Record<string, string> = {
  severity: "all",
  status: "all",
  from: "",
  to: "",
  q: "",
  page: "1",
  size: "20",
};

const SEVERITY_TONES: Record<string, "danger" | "warning" | "info"> = {
  Yüksek: "danger",
  Orta: "warning",
  Düşük: "info",
};

const STATUS_TONES: Record<string, "warning" | "info" | "neutral"> = {
  Açık: "warning",
  İnceleniyor: "info",
  Kapatıldı: "neutral",
};

export function RiskView({ query, result }: { query: RiskQuery; result: RiskResult }) {
  const { values, set, apply, reset, patch } = useFilters(DEFAULTS);
  const toast = useToast();
  const router = useRouter();
  const [detail, setDetail] = useState<RiskAlert | null>(null);
  const [busy, setBusy] = useState(false);

  /** Kararı veritabanına yaz (risk_alert_decisions) ve listeyi tazele. */
  const decide = async (action: "review" | "close") => {
    if (!detail || busy) return;
    setBusy(true);
    try {
      const res = await fetch("/api/admin/risk-alerts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, alertId: detail.id }),
      });
      const out = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        error?: string;
        message?: string;
      };
      if (!res.ok || out.error) {
        toast.error(out.error ?? "Kaydedilemedi.");
        return;
      }
      toast.success(out.message ?? "Kaydedildi.");
      setDetail(null);
      router.refresh(); // tablo anında güncellenir
    } catch {
      toast.error("Bağlantı hatası, tekrar deneyin.");
    } finally {
      setBusy(false);
    }
  };

  const columns: Column<RiskAlert>[] = [
    {
      key: "created_at",
      header: "Tarih",
      render: (r) => <span className="whitespace-nowrap">{formatDateTime(r.created_at)}</span>,
    },
    {
      key: "username",
      header: "Üye",
      render: (r) => (
        <span>
          <span className="font-medium text-fg">{r.full_name}</span>
          <span className="ml-1.5 text-[12.5px] text-fg-muted">@{r.username}</span>
        </span>
      ),
    },
    { key: "type", header: "Uyarı türü", render: (r) => <span className="font-medium text-fg">{r.type}</span> },
    {
      key: "severity",
      header: "Önem",
      render: (r) => <Badge tone={SEVERITY_TONES[r.severity]}>{r.severity}</Badge>,
    },
    {
      key: "score",
      header: "Risk skoru",
      render: (r) => (
        <div className="flex items-center gap-2">
          <div className="h-1.5 w-20 overflow-hidden rounded-full bg-fill-2">
            <div
              className={`h-full rounded-full ${
                r.score >= 75 ? "bg-danger" : r.score >= 45 ? "bg-warning" : "bg-success"
              }`}
              style={{ width: `${r.score}%` }}
            />
          </div>
          <span className="text-[12.5px] tabular-nums text-fg-muted">{r.score}</span>
        </div>
      ),
    },
    {
      key: "detail",
      header: "Açıklama",
      render: (r) => <span className="block max-w-[300px] truncate text-fg-secondary">{r.detail}</span>,
    },
    {
      key: "ip",
      header: "IP",
      render: (r) => <span className="font-mono text-[12.5px] text-fg-secondary">{r.ip}</span>,
    },
    {
      key: "status",
      header: "Durum",
      render: (r) => <Badge tone={STATUS_TONES[r.status]}>{r.status}</Badge>,
    },
    {
      key: "actions",
      header: "",
      render: (r) => (
        <button
          type="button"
          onClick={() => setDetail(r)}
          className="rounded-md px-2 py-1 text-[12.5px] font-medium text-primary hover:bg-primary-soft"
        >
          İncele
        </button>
      ),
    },
  ];

  return (
    <div className="space-y-4">
      <PageHeader
        icon={ShieldAlert}
        title="Risk & Dolandırıcılık"
        count={result.total}
        countLabel="uyarı"
        description="Otomatik risk motorunun ürettiği uyarılar — önem skoru ve inceleme durumu."
      />

      <div className="max-w-2xl">
        <Segment
          value={query.status ?? "all"}
          onChange={(v) => patch({ status: v, page: "1" })}
          options={[
            { value: "all", label: `Tümü (${result.counts.all})` },
            { value: "Açık", label: `Açık (${result.counts.open})` },
            { value: "İnceleniyor", label: `İnceleniyor (${result.counts.reviewing})` },
          ]}
        />
      </div>

      <form onSubmit={(e) => { e.preventDefault(); apply(); }}>
        <FilterBar onReset={reset}>
          <FilterField label="Önem" className="w-full sm:w-40">
            <SelectInput
              value={values.severity}
              onChange={(v) => set("severity", v)}
              options={[
                { value: "all", label: "Tüm seviyeler" },
                { value: "Yüksek", label: "Yüksek" },
                { value: "Orta", label: "Orta" },
                { value: "Düşük", label: "Düşük" },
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
            <SearchInput value={values.q} onChange={(v) => set("q", v)} placeholder="Üye, tür, IP…" />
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
        emptyTitle="Risk uyarısı yok"
        emptyHint="Seçili filtrelerle eşleşen uyarı bulunamadı."
        pagination={{
          page: query.page,
          pageSize: query.pageSize,
          total: result.total,
          onPageChange: (p) => patch({ page: String(p) }),
          onPageSizeChange: (n) => patch({ size: String(n), page: "1" }),
        }}
      />

      <Modal
        open={detail !== null}
        onClose={() => setDetail(null)}
        title="Risk Uyarısı Detayı"
        description={detail?.type}
        footer={
          <>
            <button
              type="button"
              onClick={() => setDetail(null)}
              className="h-10 rounded-lg border border-line px-4 text-sm font-medium text-fg-secondary transition-colors hover:bg-fill-1"
            >
              Kapat
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => decide("review")}
              className="h-10 rounded-lg border border-line bg-surface px-4 text-sm font-medium text-fg-secondary transition-colors hover:bg-fill-1 disabled:opacity-60"
            >
              İncelemeye Al
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => decide("close")}
              className="h-10 rounded-lg bg-primary px-4 text-sm font-semibold text-primary-fg transition-colors hover:bg-primary-hover disabled:opacity-60"
            >
              Uyarıyı Kapat
            </button>
          </>
        }
      >
        {detail && (
          <div className="space-y-4">
            <div className="flex items-center gap-2">
              <Badge tone={SEVERITY_TONES[detail.severity]}>{detail.severity} önem</Badge>
              <Badge tone={STATUS_TONES[detail.status]}>{detail.status}</Badge>
              <span className="text-[13px] text-fg-muted">Risk skoru: <b className="text-fg">{detail.score}</b></span>
            </div>
            <p className="rounded-lg bg-sunken px-3.5 py-3 text-[13.5px] leading-relaxed text-fg">
              {detail.detail}
            </p>
            <DetailRows
              rows={[
                ["Üye", `${detail.full_name} (@${detail.username})`],
                ["Uyarı türü", detail.type],
                ["IP", detail.ip],
                ["Tespit", formatDateTime(detail.created_at)],
              ]}
            />
          </div>
        )}
      </Modal>
    </div>
  );
}
