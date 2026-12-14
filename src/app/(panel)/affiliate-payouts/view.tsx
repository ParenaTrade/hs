"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Banknote, Filter, Send, Download } from "lucide-react";
import { PageHeader } from "@/components/ui/page-header";
import { FilterBar, FilterField, SearchInput, DateInput, SelectInput } from "@/components/ui/filter-bar";
import { Segment } from "@/components/ui/segment";
import { DataTable, type Column } from "@/components/ui/data-table";
import { Badge } from "@/components/ui/badge";
import { Stat } from "@/components/ui/card";
import { Modal, ConfirmDialog } from "@/components/ui/modal";
import { DetailRows } from "@/components/ui/form-modal";
import { useToast } from "@/components/ui/toast";
import { useFilters } from "@/hooks/use-filters";
import { formatDate, formatTRY } from "@/lib/format";
import type { PayoutQuery, PayoutResult, PayoutRow } from "@/lib/data/payouts";

const DEFAULTS: Record<string, string> = {
  status: "all",
  method: "all",
  from: "",
  to: "",
  q: "",
  page: "1",
  size: "20",
};

const TONES: Record<string, "success" | "warning" | "neutral"> = {
  Ödendi: "success",
  Beklemede: "warning",
  İptal: "neutral",
};

export function PayoutsView({ query, result }: { query: PayoutQuery; result: PayoutResult }) {
  const { values, set, apply, reset, patch } = useFilters(DEFAULTS);
  const toast = useToast();
  const router = useRouter();

  const [receipt, setReceipt] = useState<PayoutRow | null>(null);
  const [bulkOpen, setBulkOpen] = useState(false);

  const columns: Column<PayoutRow>[] = [
    { key: "period", header: "Dönem", render: (r) => <Badge>{r.period}</Badge> },
    {
      key: "username",
      header: "Ortak",
      render: (r) => (
        <a href="#" className="font-medium text-primary hover:underline">
          @{r.username}
        </a>
      ),
    },
    {
      key: "players",
      header: "Oyuncu",
      render: (r) => <span className="tabular-nums">{r.players}</span>,
      align: "right",
    },
    {
      key: "gross_commission",
      header: "Brüt komisyon",
      render: (r) => formatTRY(r.gross_commission),
      align: "right",
    },
    {
      key: "adjustment",
      header: "Düzeltme",
      render: (r) => (
        <span className={r.adjustment < 0 ? "text-danger" : r.adjustment > 0 ? "text-success" : "text-fg-faint"}>
          {r.adjustment === 0 ? "—" : formatTRY(r.adjustment)}
        </span>
      ),
      align: "right",
    },
    {
      key: "net_amount",
      header: "Net tutar",
      render: (r) => <span className="font-medium tabular-nums text-fg">{formatTRY(r.net_amount)}</span>,
      align: "right",
    },
    { key: "method", header: "Yöntem", render: (r) => r.method },
    {
      key: "created_at",
      header: "Tarih",
      render: (r) => <span className="whitespace-nowrap text-[12.5px] text-fg-muted">{formatDate(r.created_at)}</span>,
    },
    {
      key: "status",
      header: "Durum",
      render: (r) => <Badge tone={TONES[r.status]}>{r.status}</Badge>,
    },
    {
      key: "actions",
      header: "",
      render: (r) => (
        <button
          type="button"
          onClick={() => setReceipt(r)}
          className="rounded-md px-2 py-1 text-[12.5px] font-medium text-primary hover:bg-primary-soft"
        >
          Makbuz
        </button>
      ),
    },
  ];

  return (
    <div className="space-y-4">
      <PageHeader
        icon={Banknote}
        title="Ortak Ödemeleri"
        count={result.total}
        countLabel="ödeme"
        description="Dönemsel komisyon ödemeleri — brüt, düzeltme ve net tutar."
        action={
          <button
            type="button"
            onClick={() => setBulkOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-md bg-primary px-3 py-1.5 text-[13px] font-medium text-primary-fg transition-colors hover:bg-primary-hover"
          >
            <Send className="size-3.5" /> Toplu Ödeme Başlat
          </button>
        }
      />

      <div className="grid gap-3 grid-cols-2 sm:grid-cols-4">
        <Stat label="Ödenen toplam" value={formatTRY(result.totals.paid)} />
        <Stat label="Bekleyen toplam" value={formatTRY(result.totals.pending)} />
        <Stat label="Ödeme sayısı" value={result.counts.paid} />
        <Stat label="Bekleyen" value={result.counts.pending} />
      </div>

      <div className="max-w-2xl">
        <Segment
          value={query.status ?? "all"}
          onChange={(v) => patch({ status: v, page: "1" })}
          options={[
            { value: "all", label: `Tümü (${result.counts.all})` },
            { value: "Ödendi", label: `Ödendi (${result.counts.paid})` },
            { value: "Beklemede", label: `Beklemede (${result.counts.pending})` },
            { value: "İptal", label: `İptal (${result.counts.cancelled})` },
          ]}
        />
      </div>

      <form onSubmit={(e) => { e.preventDefault(); apply(); }}>
        <FilterBar onReset={reset}>
          <FilterField label="Yöntem" className="w-full sm:w-48">
            <SelectInput
              value={values.method}
              onChange={(v) => set("method", v)}
              options={[
                { value: "all", label: "Tüm yöntemler" },
                { value: "Banka Havalesi", label: "Banka Havalesi" },
                { value: "USDT (TRON)", label: "USDT (TRON)" },
                { value: "Papara", label: "Papara" },
                { value: "Cüzdan", label: "Cüzdan" },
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
            <SearchInput value={values.q} onChange={(v) => set("q", v)} placeholder="Ortak, dönem…" />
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
        emptyTitle="Ödeme bulunamadı"
        emptyHint="Seçili filtrelerle eşleşen ödeme kaydı yok."
        pagination={{
          page: query.page,
          pageSize: query.pageSize,
          total: result.total,
          onPageChange: (p) => patch({ page: String(p) }),
          onPageSizeChange: (n) => patch({ size: String(n), page: "1" }),
        }}
      />

      <Modal
        open={receipt !== null}
        onClose={() => setReceipt(null)}
        title="Ödeme Makbuzu"
        description={receipt ? `${receipt.period} dönemi · @${receipt.username}` : undefined}
        footer={
          <>
            <button
              type="button"
              onClick={() => setReceipt(null)}
              className="h-10 rounded-lg border border-line px-4 text-sm font-medium text-fg-secondary transition-colors hover:bg-fill-1"
            >
              Kapat
            </button>
            <button
              type="button"
              onClick={() => {
                if (!receipt) return;
                // Gerçek makbuz dosyası: yazdırılabilir HTML (tarayıcıdan PDF kaydedilebilir).
                const rowsHtml = [
                  ["Makbuz no", `PAY-${receipt.id.toUpperCase()}`],
                  ["Dönem", receipt.period],
                  ["Ortak", `@${receipt.username}`],
                  ["Oyuncu sayısı", receipt.players.toLocaleString("tr-TR")],
                  ["Brüt komisyon", formatTRY(receipt.gross_commission)],
                  ["Düzeltme", receipt.adjustment === 0 ? "—" : formatTRY(receipt.adjustment)],
                  ["Net tutar", formatTRY(receipt.net_amount)],
                  ["Yöntem", receipt.method],
                  ["Tarih", formatDate(receipt.created_at)],
                  ["Durum", receipt.status],
                ]
                  .map(([k, v]) => `<tr><th>${k}</th><td>${v}</td></tr>`)
                  .join("");
                const html = `<!doctype html><html lang="tr"><head><meta charset="utf-8"><title>Ödeme Makbuzu PAY-${receipt.id.toUpperCase()}</title><style>body{font-family:Segoe UI,Arial,sans-serif;margin:40px;color:#111}h1{font-size:20px}table{border-collapse:collapse;width:100%}th,td{border:1px solid #ddd;padding:8px;text-align:left;font-size:14px}th{width:200px;background:#f5f5f5}</style></head><body><h1>Heraklesbet — Ödeme Makbuzu</h1><table>${rowsHtml}</table></body></html>`;
                const blob = new Blob([html], { type: "text/html;charset=utf-8" });
                const url = URL.createObjectURL(blob);
                const a = document.createElement("a");
                a.href = url;
                a.download = `PAY-${receipt.id.toUpperCase()}.html`;
                document.body.appendChild(a);
                a.click();
                a.remove();
                setTimeout(() => URL.revokeObjectURL(url), 2000);
                toast.success("Makbuz indirildi (yazdır → PDF olarak kaydedebilirsiniz).");
              }}
              className="inline-flex h-10 items-center gap-2 rounded-lg bg-primary px-4 text-sm font-semibold text-primary-fg transition-colors hover:bg-primary-hover"
            >
              <Download className="size-4" /> İndir
            </button>
          </>
        }
      >
        {receipt && (
          <div className="space-y-4">
            <div className="rounded-lg border border-line bg-sunken px-4 py-3 text-center">
              <div className="text-[12px] text-fg-muted">Net ödeme tutarı</div>
              <div className="mt-1 text-2xl font-semibold tabular-nums text-fg">
                {formatTRY(receipt.net_amount)}
              </div>
            </div>
            <DetailRows
              rows={[
                ["Makbuz no", <code key="c" className="font-mono text-[12.5px]">PAY-{receipt.id.toUpperCase()}</code>],
                ["Dönem", receipt.period],
                ["Ortak", `@${receipt.username}`],
                ["Oyuncu sayısı", receipt.players.toLocaleString("tr-TR")],
                ["Brüt komisyon", formatTRY(receipt.gross_commission)],
                [
                  "Düzeltme",
                  <span key="a" className={receipt.adjustment < 0 ? "text-danger" : "text-success"}>
                    {receipt.adjustment === 0 ? "—" : formatTRY(receipt.adjustment)}
                  </span>,
                ],
                ["Net tutar", formatTRY(receipt.net_amount)],
                ["Yöntem", receipt.method],
                ["Tarih", formatDate(receipt.created_at)],
                ["Durum", receipt.status],
              ]}
            />
          </div>
        )}
      </Modal>

      <ConfirmDialog
        open={bulkOpen}
        title="Toplu Ödeme Başlat"
        danger={false}
        confirmLabel="Ödemeleri Başlat"
        message={
          <>
            <b>{result.counts.pending}</b> bekleyen ödemenin toplamı{" "}
            <b>{formatTRY(result.totals.pending)}</b>. Tüm bekleyen ödemeler gönderim kuyruğuna alınacak.
          </>
        }
        onConfirm={async () => {
          try {
            const res = await fetch("/api/admin/referral-claims", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ action: "bulk-approve" }),
            });
            const out = (await res.json().catch(() => ({}))) as {
              ok?: boolean;
              error?: string;
              message?: string;
            };
            if (!res.ok || out.error) {
              toast.error(out.error ?? "Toplu ödeme başlatılamadı.");
            } else {
              toast.success(out.message ?? "Toplu ödeme kuyruğa alındı.");
              router.refresh();
            }
          } catch {
            toast.error("İşlem sırasında hata oluştu.");
          }
          setBulkOpen(false);
        }}
        onCancel={() => setBulkOpen(false)}
      />
    </div>
  );
}
