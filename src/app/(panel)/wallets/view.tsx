"use client";

import { useState } from "react";
import { Wallet, Search, Copy } from "lucide-react";
import { PageHeader } from "@/components/ui/page-header";
import { FilterBar, FilterField, SearchInput } from "@/components/ui/filter-bar";
import { DataTable, type Column } from "@/components/ui/data-table";
import { Badge } from "@/components/ui/badge";
import { Modal } from "@/components/ui/modal";
import { DetailRows } from "@/components/ui/form-modal";
import { useToast } from "@/components/ui/toast";
import { useFilters } from "@/hooks/use-filters";
import { formatDate, formatDateTime, formatTRY } from "@/lib/format";
import type { WalletQuery, WalletResult, WalletRow } from "@/lib/data/wallets";

const DEFAULTS: Record<string, string> = {
  q: "",
  page: "1",
  size: "20",
};

export function WalletsView({ query, result }: { query: WalletQuery; result: WalletResult }) {
  const { values, set, apply, reset, patch } = useFilters(DEFAULTS);
  const toast = useToast();
  const [detail, setDetail] = useState<WalletRow | null>(null);
  const [busy, setBusy] = useState(false);

  const copy = (text: string) => {
    navigator.clipboard?.writeText(text).then(
      () => toast.success("Adres panoya kopyalandı."),
      () => toast.error("Kopyalama başarısız oldu."),
    );
  };

  const columns: Column<WalletRow>[] = [
    {
      key: "member",
      header: "Üye",
      render: (r) => (
        <span>
          <span className="font-medium text-fg">{r.full_name}</span>
          <span className="ml-1.5 text-[12.5px] text-fg-muted">@{r.username}</span>
        </span>
      ),
    },
    {
      key: "address",
      header: "Adres",
      render: (r) => (
        <span className="flex items-center gap-1.5">
          <code className="max-w-[220px] truncate font-mono text-[12.5px] text-fg-secondary">
            {r.address}
          </code>
          <button
            type="button"
            aria-label="Adresi kopyala"
            onClick={(e) => {
              e.stopPropagation();
              copy(r.address);
            }}
            className="rounded p-1 text-fg-faint transition-colors hover:bg-fill-2 hover:text-fg-secondary"
          >
            <Copy className="size-3" />
          </button>
        </span>
      ),
    },
    { key: "network", header: "Ağ", render: (r) => <Badge>{r.network}</Badge> },
    { key: "balance", header: "Bakiye", render: (r) => formatTRY(r.balance), align: "right" },
    {
      key: "last_checked_at",
      header: "Son kontrol",
      render: (r) =>
        r.last_checked_at ? (
          <span className="whitespace-nowrap">{formatDateTime(r.last_checked_at)}</span>
        ) : (
          <Badge tone="warning">Kontrol edilmedi</Badge>
        ),
    },
    {
      key: "created_at",
      header: "Oluşturulma",
      render: (r) => <span className="whitespace-nowrap">{formatDate(r.created_at)}</span>,
    },
    {
      key: "actions",
      header: "İşlem",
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
        icon={Wallet}
        title="Cüzdanlar"
        count={result.total}
        countLabel="cüzdan"
        description="Üyelerin TRON (TRC20) cüzdan adresleri ve son kontrol zamanları."
      />

      <form onSubmit={(e) => { e.preventDefault(); apply(); }}>
        <FilterBar onReset={reset}>
          <FilterField label="Ara" className="w-full sm:flex-1">
            <SearchInput
              value={values.q}
              onChange={(v) => set("q", v)}
              placeholder="Üye, adres veya ağ ara…"
            />
          </FilterField>
          <FilterField label=" " className="self-end">
            <button
              type="submit"
              className="inline-flex h-10 items-center gap-1.5 rounded-lg bg-primary px-4 text-sm font-medium text-primary-fg transition-colors hover:bg-primary-hover"
            >
              <Search className="size-4" /> Ara
            </button>
          </FilterField>
        </FilterBar>
      </form>

      <DataTable
        columns={columns}
        rows={result.rows}
        rowKey={(r) => r.id}
        emptyTitle="Cüzdan bulunamadı"
        emptyHint="Arama terimiyle eşleşen cüzdan yok."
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
        title="Cüzdan Detayı"
        description={detail ? `@${detail.username}` : undefined}
        footer={
          <>
            <button
              type="button"
              onClick={() => detail && copy(detail.address)}
              className="h-10 rounded-lg border border-line px-4 text-sm font-medium text-fg-secondary transition-colors hover:bg-fill-1"
            >
              Adresi Kopyala
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => {
                if (!detail) return;
                setBusy(true);
                fetch("/api/admin/wallets", {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({
                    action: "check",
                    address: detail.address,
                    memberId: detail.id,
                  }),
                })
                  .then((r) => r.json())
                  .then((data) => {
                    if (data.ok) {
                      toast.success(data.message);
                      setDetail({
                        ...detail,
                        last_checked_at: new Date().toISOString(),
                      });
                    } else {
                      toast.error(data.error ?? "Bakiye okunamadı.");
                    }
                  })
                  .catch(() => toast.error("Bağlantı hatası, tekrar deneyin."))
                  .finally(() => setBusy(false));
              }}
              className="h-10 rounded-lg bg-primary px-4 text-sm font-semibold text-primary-fg transition-colors hover:bg-primary-hover disabled:opacity-50"
            >
              {busy ? "Kontrol ediliyor…" : "Bakiyeyi Kontrol Et"}
            </button>
          </>
        }
      >
        {detail && (
          <div className="space-y-4">
            <div className="rounded-lg bg-sunken px-3.5 py-3">
              <div className="text-[12px] text-fg-muted">TRON (TRC20) adresi</div>
              <code className="mt-1 block break-all font-mono text-[13px] text-fg">
                {detail.address}
              </code>
            </div>
            <DetailRows
              rows={[
                ["Üye", `${detail.full_name} (@${detail.username})`],
                ["Ağ", detail.network],
                ["Bakiye", formatTRY(detail.balance)],
                [
                  "Son kontrol",
                  detail.last_checked_at ? formatDateTime(detail.last_checked_at) : "Kontrol edilmedi",
                ],
                ["Oluşturulma", formatDate(detail.created_at)],
              ]}
            />
          </div>
        )}
      </Modal>
    </div>
  );
}
