"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Gift, Filter } from "lucide-react";
import { ExportActions } from "@/components/ui/export-actions";
import { PageHeader } from "@/components/ui/page-header";
import { FilterBar, FilterField, SearchInput, DateInput, SelectInput } from "@/components/ui/filter-bar";
import { DataTable, type Column } from "@/components/ui/data-table";
import { Badge } from "@/components/ui/badge";
import { Stat } from "@/components/ui/card";
import { Modal } from "@/components/ui/modal";
import { DetailRows } from "@/components/ui/form-modal";
import { useToast } from "@/components/ui/toast";
import { useFilters } from "@/hooks/use-filters";
import { formatDateTime, formatTRY } from "@/lib/format";
import type { DenemeQuery, DenemeResult, DenemeGrant } from "@/lib/data/deneme";

const DEFAULTS: Record<string, string> = {
  status: "all",
  from: "",
  to: "",
  q: "",
  page: "1",
  size: "20",
};

const TONES: Record<string, "success" | "info" | "warning" | "neutral"> = {
  Verildi: "info",
  "Çevrim Tamamlandı": "success",
  İptal: "neutral",
  Reddedildi: "warning",
};

export function DenemeView({ query, result }: { query: DenemeQuery; result: DenemeResult }) {
  const { values, set, apply, reset, patch } = useFilters(DEFAULTS);
  const toast = useToast();
  const router = useRouter();
  const [detail, setDetail] = useState<DenemeGrant | null>(null);

  const columns: Column<DenemeGrant>[] = [
    {
      key: "created_at",
      header: "Verilme",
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
    {
      key: "amount",
      header: "Bonus",
      render: (r) => <span className="font-medium text-fg">{formatTRY(r.amount)}</span>,
      align: "right",
    },
    {
      key: "wagered",
      header: "Çevrim",
      render: (r) => {
        const pct = Math.min(100, Math.round((r.wagered / r.required) * 100));
        return (
          <div className="flex items-center gap-2">
            <div className="h-1.5 w-20 overflow-hidden rounded-full bg-fill-2">
              <div
                className={`h-full rounded-full ${pct >= 100 ? "bg-success" : "bg-primary"}`}
                style={{ width: `${pct}%` }}
              />
            </div>
            <span className="text-[12.5px] tabular-nums text-fg-muted">%{pct}</span>
          </div>
        );
      },
    },
    {
      key: "required",
      header: "Gereken",
      render: (r) => <span className="text-fg-secondary">{formatTRY(r.required)}</span>,
      align: "right",
    },
    {
      key: "status",
      header: "Durum",
      render: (r) => <Badge tone={TONES[r.status]}>{r.status}</Badge>,
    },
    {
      key: "ip",
      header: "IP",
      render: (r) => <span className="font-mono text-[12.5px] text-fg-secondary">{r.ip}</span>,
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
          Detay
        </button>
      ),
    },
  ];

  return (
    <div className="space-y-4">
      <PageHeader
        icon={Gift}
        title="Deneme Bonusu Paneli"
        count={result.total}
        countLabel="kayıt"
        description="Deneme bonusu dağıtımları, çevrim durumları ve dönüşüm özeti."
        action={<ExportActions scope="deneme bonusu kayıtları" formats={["excel"]} />}
      />

      <div className="grid gap-3 grid-cols-2 sm:grid-cols-4">
        <Stat label="Verilen (aktif)" value={formatTRY(result.totals.granted)} />
        <Stat label="Çevrim tamamlanan" value={formatTRY(result.totals.converted)} />
        <Stat label="İptal / reddedilen" value={formatTRY(result.totals.cancelled)} />
        <Stat label="Dönüşüm oranı" value={`%${result.total ? Math.round((result.counts["Çevrim Tamamlandı"] / result.total) * 100) : 0}`} />
      </div>

      <form onSubmit={(e) => { e.preventDefault(); apply(); }}>
        <FilterBar onReset={reset}>
          <FilterField label="Durum" className="w-full sm:w-52">
            <SelectInput
              value={values.status}
              onChange={(v) => set("status", v)}
              options={[
                { value: "all", label: "Tüm durumlar" },
                { value: "Verildi", label: `Verildi (${result.counts["Verildi"] ?? 0})` },
                { value: "Çevrim Tamamlandı", label: `Çevrim Tamamlandı (${result.counts["Çevrim Tamamlandı"] ?? 0})` },
                { value: "İptal", label: `İptal (${result.counts["İptal"] ?? 0})` },
                { value: "Reddedildi", label: `Reddedildi (${result.counts["Reddedildi"] ?? 0})` },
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
            <SearchInput value={values.q} onChange={(v) => set("q", v)} placeholder="Üye, IP…" />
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
        emptyTitle="Deneme bonusu kaydı yok"
        emptyHint="Seçili filtrelerle eşleşen dağıtım bulunamadı."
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
        title="Deneme Bonusu Detayı"
        description={detail ? `@${detail.username}` : undefined}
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
              onClick={async () => {
                if (!detail) return;
                try {
                  const res = await fetch("/api/admin/deneme", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ action: "cancel", grantId: detail.id }),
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
                  toast.success(out.message ?? "İptal edildi.");
                  setDetail(null);
                  router.refresh();
                } catch {
                  toast.error("İşlem sırasında hata oluştu.");
                }
              }}
              className="h-10 rounded-lg border border-danger bg-surface px-4 text-sm font-medium text-danger transition-colors hover:bg-danger-soft"
            >
              İptal Et
            </button>
          </>
        }
      >
        {detail && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-lg bg-sunken px-3.5 py-3">
                <div className="text-[12px] text-fg-muted">Bonus tutarı</div>
                <div className="mt-0.5 text-lg font-semibold text-fg">{formatTRY(detail.amount)}</div>
              </div>
              <div className="rounded-lg bg-sunken px-3.5 py-3">
                <div className="text-[12px] text-fg-muted">Çevrim gereken</div>
                <div className="mt-0.5 text-lg font-semibold text-fg">{formatTRY(detail.required)}</div>
              </div>
            </div>
            <DetailRows
              rows={[
                ["Üye", `${detail.full_name} (@${detail.username})`],
                ["Durum", detail.status],
                ["Verilme", formatDateTime(detail.created_at)],
                ["Son geçerlilik", formatDateTime(detail.expires_at)],
                ["IP", detail.ip],
              ]}
            />
          </div>
        )}
      </Modal>
    </div>
  );
}
