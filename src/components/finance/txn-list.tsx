"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowDownToLine, ArrowUpFromLine, Eye } from "lucide-react";
import { PageHeader } from "@/components/ui/page-header";
import { FilterBar, FilterField, SearchInput, DateInput, NumberInput, SelectInput } from "@/components/ui/filter-bar";
import { Segment } from "@/components/ui/segment";
import { DataTable, type Column } from "@/components/ui/data-table";
import { StatusBadge } from "@/components/ui/badge";
import { Modal } from "@/components/ui/modal";
import { DetailRows } from "@/components/ui/form-modal";
import { useToast } from "@/components/ui/toast";
import { useFilters } from "@/hooks/use-filters";
import { formatDateTime, formatTRY, formatNumber } from "@/lib/format";
import type { Transaction, TxnStatus } from "@/lib/types";
import type { TxnQuery, TxnResult } from "@/lib/data/transactions";

type Row = Transaction & { username: string };

const STATUS_OPTIONS = [
  { value: "pending", label: "Beklemede" },
  { value: "approved", label: "Onaylandı" },
  { value: "rejected", label: "Reddedildi" },
  { value: "all", label: "Tümü" },
];

const DEFAULTS: Record<string, string> = {
  status: "pending",
  q: "",
  from: "",
  to: "",
  min: "",
  max: "",
  asset: "all",
  page: "1",
  size: "20",
};

/**
 * Liste görünümü. İkon prop olarak alınmaz: RSC → client sınırında
 * bileşen (fonksiyon) geçirilemez, burada type'a göre seçilir.
 */
export function TxnList({
  title,
  description,
  type,
  query,
  result,
}: {
  title: string;
  description: string;
  type: "deposit" | "withdrawal";
  query: TxnQuery;
  result: TxnResult;
}) {
  const { values, set, apply, reset, patch } = useFilters(DEFAULTS);
  const toast = useToast();
  const router = useRouter();
  const icon = type === "deposit" ? ArrowDownToLine : ArrowUpFromLine;

  const [detail, setDetail] = useState<Row | null>(null);
  const [overrides, setOverrides] = useState<Record<string, TxnStatus>>({});
  const [busy, setBusy] = useState(false);

  /** Detay penceresindeki onay/red — gerçekten API'ye gider, sonra sayfa yenilenir. */
  const decide = async (status: TxnStatus) => {
    if (!detail || busy) return;
    setBusy(true);
    try {
      const res = await fetch("/api/admin/transactions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: status === "approved" ? "approve" : "reject",
          txnId: detail.id,
        }),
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
      setOverrides((prev) => ({ ...prev, [detail.id]: status }));
      toast.success(out.message ?? "Talep karara bağlandı.");
      setDetail(null);
      router.refresh();
    } catch {
      toast.error("İşlem sırasında hata oluştu.");
    } finally {
      setBusy(false);
    }
  };

  /** Sayfa sonuçlarına lokal kararları uygula. */
  const rows: Row[] = result.rows.map((r) => (overrides[r.id] ? { ...r, status: overrides[r.id] } : r));

  const columns: Column<Row>[] = [
    {
      key: "date",
      header: "Tarih",
      render: (r) => (
        <span className="whitespace-nowrap text-[13px] text-fg-muted">
          {formatDateTime(r.created_at)}
        </span>
      ),
    },
    {
      key: "member",
      header: "Üye",
      render: (r) => (
        <span className="font-medium text-fg">@{r.username}</span>
      ),
    },
    {
      key: "asset",
      header: "Varlık",
      render: (r) => (
        <span className="text-[13px] text-fg-muted">{r.asset}</span>
      ),
    },
    {
      key: "amount",
      header: "Tutar",
      align: "right",
      render: (r) => (
        <span className="font-medium text-fg">
          {formatNumber(r.amount, 2)} {r.asset}
        </span>
      ),
    },
    {
      key: "try",
      header: "TRY",
      align: "right",
      render: (r) => (
        <span className="text-fg-secondary">{formatTRY(r.try_amount)}</span>
      ),
    },
    {
      key: "status",
      header: "Durum",
      render: (r) => <StatusBadge status={r.status} />,
    },
    {
      key: "detail",
      header: "Detay",
      render: (r) => (
        <span className="text-[13px] text-fg-muted">
          {r.provider ?? "—"}
          {r.provider_ref && (
            <span className="ml-1.5 rounded bg-fill-2 px-1.5 py-px font-mono text-[11.5px]">
              {r.provider_ref}
            </span>
          )}
        </span>
      ),
    },
    {
      key: "actions",
      header: "İşlem",
      align: "right",
      render: (r) => (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            setDetail(r);
          }}
          className="inline-flex items-center gap-1.5 rounded-md border border-line px-2.5 py-1 text-[12.5px] font-medium text-fg-secondary transition-colors hover:bg-fill-1"
        >
          <Eye className="size-3.5" />
          İncele
        </button>
      ),
    },
  ];

  return (
    <div className="space-y-4">
      <PageHeader
        icon={icon}
        title={title}
        count={result.total}
        countLabel={type === "deposit" ? "yatırım" : "çekim"}
        description={description}
      />

      <form
        onSubmit={(e) => {
          e.preventDefault();
          apply();
        }}
      >
        <FilterBar onReset={reset}>
          <FilterField label="Durum" className="min-w-[320px] flex-1">
            <Segment
              options={STATUS_OPTIONS}
              value={values.status}
              onChange={(v) => set("status", v)}
              label="Durum"
            />
          </FilterField>

          <FilterField label="Üye" className="w-full sm:w-52">
            <SearchInput
              value={values.q}
              onChange={(v) => set("q", v)}
              placeholder="kullanıcı adı"
            />
          </FilterField>

          <FilterField label="Başlangıç" className="w-full sm:w-40">
            <DateInput value={values.from} onChange={(v) => set("from", v)} />
          </FilterField>

          <FilterField label="Bitiş" className="w-full sm:w-40">
            <DateInput value={values.to} onChange={(v) => set("to", v)} />
          </FilterField>

          <FilterField label="Min tutar" className="w-full sm:w-28">
            <NumberInput value={values.min} onChange={(v) => set("min", v)} placeholder="0" />
          </FilterField>

          <FilterField label="Max tutar" className="w-full sm:w-28">
            <NumberInput value={values.max} onChange={(v) => set("max", v)} placeholder="Sınırsız" />
          </FilterField>

          <FilterField label="Varlık" className="w-full sm:w-32">
            <SelectInput
              value={values.asset}
              onChange={(v) => set("asset", v)}
              options={[
                { value: "all", label: "Tümü" },
                { value: "TRY", label: "TRY" },
                { value: "USDT", label: "USDT" },
                { value: "BTC", label: "BTC" },
              ]}
            />
          </FilterField>
        </FilterBar>
      </form>

      {result.isDemo && (
        <p className="text-[12.5px] text-fg-faint">
          Demo veri — Supabase bağlandığında gerçek yatırımlar listelenir.
        </p>
      )}

      <DataTable
        columns={columns}
        rows={rows}
        rowKey={(r) => r.id}
        emptyTitle="Yatırım bulunamadı"
        emptyHint="Seçilen filtrelerle eşleşen bir yatırım kaydı yok. Filtreleri değiştirip tekrar deneyin."
        pagination={{
          page: query.page ?? 1,
          pageSize: query.pageSize ?? 20,
          total: result.total,
          onPageChange: (p) => patch({ page: String(p) }),
          onPageSizeChange: (n) => patch({ size: String(n), page: "1" }),
        }}
      />

      <Modal
        open={detail !== null}
        onClose={() => setDetail(null)}
        title={type === "deposit" ? "Yatırım Detayı" : "Çekim Detayı"}
        description={
          detail
            ? `${formatDateTime(detail.created_at)} · @${detail.username}`
            : undefined
        }
        footer={
          <>
            <button
              type="button"
              onClick={() => setDetail(null)}
              className="h-10 rounded-lg border border-line px-4 text-sm font-medium text-fg-secondary transition-colors hover:bg-fill-1"
            >
              Kapat
            </button>
            {detail?.status === "pending" && (
              <>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => decide("rejected")}
                  className="h-10 rounded-lg border border-danger px-4 text-sm font-semibold text-danger transition-colors hover:bg-danger-soft disabled:opacity-60"
                >
                  Reddet
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => decide("approved")}
                  className="h-10 rounded-lg bg-primary px-5 text-sm font-semibold text-primary-fg transition-colors hover:bg-primary-hover disabled:opacity-60"
                >
                  Onayla
                </button>
              </>
            )}
          </>
        }
      >
        {detail && (
          <DetailRows
            rows={[
              [
                "İşlem no",
                <span key="id" className="font-mono text-[12.5px]">
                  {detail.id}
                </span>,
              ],
              ["Tarih", formatDateTime(detail.created_at)],
              [
                "Üye",
                <Link
                  key="member"
                  href={`/users/${detail.member_id}`}
                  className="text-primary hover:underline"
                >
                  @{detail.username}
                </Link>,
              ],
              ["Tür", type === "deposit" ? "Yatırım" : "Çekim"],
              ["Varlık", detail.asset],
              ["Tutar", `${formatNumber(detail.amount, 2)} ${detail.asset}`],
              ["TRY karşılığı", formatTRY(detail.try_amount)],
              ["Durum", <StatusBadge key="status" status={detail.status} />],
              ["Sağlayıcı", detail.provider ?? "—"],
              [
                "Referans",
                detail.provider_ref ? (
                  <span key="ref" className="font-mono text-[12.5px]">
                    {detail.provider_ref}
                  </span>
                ) : (
                  "—"
                ),
              ],
              [
                "Karar veren",
                String(
                  (detail.meta?.decided_by_name as string | undefined) ??
                    detail.decided_by ??
                    "—",
                ),
              ],
              [
                "Karar tarihi",
                detail.decided_at ? formatDateTime(detail.decided_at) : "—",
              ],
            ]}
          />
        )}
      </Modal>
    </div>
  );
}
