"use client";

import { Wifi, RefreshCw } from "lucide-react";
import { PageHeader } from "@/components/ui/page-header";
import { Segment } from "@/components/ui/segment";
import { DataTable, type Column } from "@/components/ui/data-table";
import { Badge } from "@/components/ui/badge";
import { useFilters } from "@/hooks/use-filters";
import { useRouter } from "next/navigation";
import { formatDateTime, formatTRY, formatRelative } from "@/lib/format";
import type { OnlineQuery, OnlineResult, OnlinePlayer, OnlineOperator } from "@/lib/data/online";

const DEFAULTS: Record<string, string> = {
  tab: "player",
  page: "1",
  size: "20",
};

export function OnlineView({ query, result }: { query: OnlineQuery; result: OnlineResult }) {
  const { patch } = useFilters(DEFAULTS);
  const router = useRouter();

  const playerColumns: Column<OnlinePlayer>[] = [
    {
      key: "username",
      header: "Oyuncu",
      render: (r) => (
        <span>
          <a href={`/users/${r.id}`} className="font-medium text-primary hover:underline">
            @{r.username}
          </a>
          <span className="ml-1.5 text-[12.5px] text-fg-muted">{r.full_name}</span>
        </span>
      ),
    },
    { key: "ip", header: "IP", render: (r) => <span className="font-mono text-[12.5px]">{r.ip}</span> },
    { key: "device", header: "Cihaz", render: (r) => r.device },
    {
      key: "session_started",
      header: "Oturum",
      render: (r) => <span className="whitespace-nowrap">{formatDateTime(r.session_started)}</span>,
    },
    {
      key: "last_seen",
      header: "Son aktivite",
      render: (r) => <span className="whitespace-nowrap">{formatRelative(r.last_seen)}</span>,
    },
    { key: "balance", header: "Bakiye", render: (r) => formatTRY(r.balance), align: "right" },
  ];

  const operatorColumns: Column<OnlineOperator>[] = [
    {
      key: "username",
      header: "Operatör",
      render: (r) => (
        <span>
          <span className="font-medium text-fg">{r.full_name}</span>
          <span className="ml-1.5 text-[12.5px] text-fg-muted">@{r.username}</span>
        </span>
      ),
    },
    { key: "role", header: "Rol", render: (r) => <Badge tone="primary">{r.role}</Badge> },
    {
      key: "last_action",
      header: "Son işlem",
      render: (r) => <span className="font-mono text-[12.5px] text-fg-secondary">{r.last_action}</span>,
    },
    { key: "ip", header: "IP", render: (r) => <span className="font-mono text-[12.5px]">{r.ip}</span> },
    {
      key: "last_seen",
      header: "Son görülme",
      render: (r) => <span className="whitespace-nowrap">{formatDateTime(r.last_seen)}</span>,
    },
  ];

  const isPlayer = (query.tab ?? "player") === "player";

  return (
    <div className="space-y-4">
      <PageHeader
        icon={Wifi}
        title="Çevrimiçi Üyeler"
        count={isPlayer ? result.players.total : result.operators.total}
        countLabel="çevrimiçi"
        description="Anlık oturumlar — yaklaşık 15 saniyede bir otomatik yenilenir."
        action={
          <button
            type="button"
            onClick={() => router.refresh()}
            className="inline-flex items-center gap-1.5 rounded-md border border-line bg-surface px-3 py-1.5 text-[13px] font-medium text-fg-secondary transition-colors hover:bg-fill-1"
          >
            <RefreshCw className="size-3.5" /> Yenile
          </button>
        }
      />

      <div className="max-w-md">
        <Segment
          value={query.tab ?? "player"}
          onChange={(v) => patch({ tab: v, page: "1" })}
          options={[
            { value: "player", label: `Oyuncu (${result.players.total})` },
            { value: "operator", label: `Operatör (${result.operators.total})` },
          ]}
        />
      </div>

      {isPlayer ? (
        <DataTable
          columns={playerColumns}
          rows={result.players.rows}
          rowKey={(r) => r.id}
          emptyTitle="Çevrimiçi oyuncu yok"
          emptyHint="Bu anda oturumu açık oyuncu bulunmuyor."
          pagination={{
            page: query.page,
            pageSize: query.pageSize,
            total: result.players.total,
            onPageChange: (p) => patch({ page: String(p) }),
            onPageSizeChange: (n) => patch({ size: String(n), page: "1" }),
          }}
        />
      ) : (
        <DataTable
          columns={operatorColumns}
          rows={result.operators.rows}
          rowKey={(r) => r.id}
          emptyTitle="Çevrimiçi operatör yok"
          emptyHint="Bu anda oturumu açık operatör bulunmuyor."
          pagination={{
            page: query.page,
            pageSize: query.pageSize,
            total: result.operators.total,
            onPageChange: (p) => patch({ page: String(p) }),
            onPageSizeChange: (n) => patch({ size: String(n), page: "1" }),
          }}
        />
      )}
    </div>
  );
}
