"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Users, Filter } from "lucide-react";
import { PageHeader } from "@/components/ui/page-header";
import { FilterBar, FilterField, SearchInput, DateInput, SelectInput } from "@/components/ui/filter-bar";
import { Segment } from "@/components/ui/segment";
import { DataTable, type Column } from "@/components/ui/data-table";
import { Badge } from "@/components/ui/badge";
import { Modal } from "@/components/ui/modal";
import { useToast } from "@/components/ui/toast";
import { useFilters } from "@/hooks/use-filters";
import { formatDate, formatTRY } from "@/lib/format";
import type { MultiQuery, MultiResult, MultiAccountGroup } from "@/lib/data/multi-account";

const DEFAULTS: Record<string, string> = {
  status: "all",
  reason: "all",
  from: "",
  to: "",
  q: "",
  page: "1",
  size: "20",
};

const STATUS_TONES: Record<string, "warning" | "danger" | "neutral"> = {
  Açık: "warning",
  Doğrulandı: "danger",
  Reddedildi: "neutral",
};

export function MultiAccountView({ query, result }: { query: MultiQuery; result: MultiResult }) {
  const { values, set, apply, reset, patch } = useFilters(DEFAULTS);
  const toast = useToast();
  const router = useRouter();
  const [detail, setDetail] = useState<MultiAccountGroup | null>(null);

  /** Grup kararını /api/admin/risk-groups üzerinden kalıcı yazar. */
  const postGroup = async (
    action: "confirm" | "reject",
    groupId: string,
  ): Promise<{ ok: boolean; message: string }> => {
    try {
      const res = await fetch("/api/admin/risk-groups", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, groupId }),
      });
      const out = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        error?: string;
        message?: string;
      };
      if (!res.ok || out.error) return { ok: false, message: out.error ?? "İşlem başarısız." };
      router.refresh();
      return { ok: true, message: out.message ?? "İşlem tamamlandı." };
    } catch {
      return { ok: false, message: "İşlem sırasında hata oluştu." };
    }
  };

  const columns: Column<MultiAccountGroup>[] = [
    {
      key: "created_at",
      header: "Tespit",
      render: (r) => <span className="whitespace-nowrap">{formatDate(r.created_at)}</span>,
    },
    {
      key: "members",
      header: "Üyeler",
      render: (r) => (
        <div className="flex flex-wrap gap-1">
          {r.members.slice(0, 3).map((m) => (
            <a
              key={m.username}
              href="#"
              className="rounded bg-fill-1 px-1.5 py-0.5 text-[12.5px] font-medium text-primary hover:bg-primary-soft"
            >
              @{m.username}
            </a>
          ))}
          {r.members.length > 3 && (
            <span className="rounded bg-fill-1 px-1.5 py-0.5 text-[12.5px] text-fg-muted">
              +{r.members.length - 3}
            </span>
          )}
        </div>
      ),
    },
    { key: "reason", header: "Eşleşme", render: (r) => <Badge>{r.reason}</Badge> },
    {
      key: "shared",
      header: "Ortak veri",
      render: (r) => <span className="font-mono text-[12.5px] text-fg-secondary">{r.shared}</span>,
    },
    {
      key: "confidence",
      header: "Güven",
      render: (r) => (
        <div className="flex items-center gap-2">
          <div className="h-1.5 w-16 overflow-hidden rounded-full bg-fill-2">
            <div
              className={`h-full rounded-full ${r.confidence >= 75 ? "bg-danger" : "bg-warning"}`}
              style={{ width: `${r.confidence}%` }}
            />
          </div>
          <span className="text-[12.5px] tabular-nums text-fg-muted">%{r.confidence}</span>
        </div>
      ),
    },
    {
      key: "member_count",
      header: "Hesap",
      render: (r) => <span className="font-medium tabular-nums text-fg">{r.member_count}</span>,
      align: "right",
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
          Grubu incele
        </button>
      ),
    },
  ];

  return (
    <div className="space-y-4">
      <PageHeader
        icon={Users}
        title="Çoklu Hesap Tespiti"
        count={result.total}
        countLabel="grup"
        description={`IP, cihaz ve ödeme kesişimlerinden tespit edilen hesap grupları — toplam ${result.totalAccounts} hesap.`}
      />

      <div className="max-w-xl">
        <Segment
          value={query.status ?? "all"}
          onChange={(v) => patch({ status: v, page: "1" })}
          options={[
            { value: "all", label: `Tümü (${result.counts.all})` },
            { value: "Açık", label: `Açık (${result.counts.open})` },
            { value: "Doğrulandı", label: `Doğrulandı (${result.counts.confirmed})` },
            { value: "Reddedildi", label: `Reddedildi (${result.counts.rejected})` },
          ]}
        />
      </div>

      <form onSubmit={(e) => { e.preventDefault(); apply(); }}>
        <FilterBar onReset={reset}>
          <FilterField label="Eşleşme" className="w-full sm:w-48">
            <SelectInput
              value={values.reason}
              onChange={(v) => set("reason", v)}
              options={[
                { value: "all", label: "Tüm eşleşmeler" },
                { value: "Aynı IP", label: "Aynı IP" },
                { value: "Aynı cihaz parmak izi", label: "Aynı cihaz parmak izi" },
                { value: "Aynı ödeme yöntemi", label: "Aynı ödeme yöntemi" },
                { value: "Aynı telefon", label: "Aynı telefon" },
                { value: "Aynı adres", label: "Aynı adres" },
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
            <SearchInput value={values.q} onChange={(v) => set("q", v)} placeholder="Üye, IP, cihaz…" />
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
        emptyTitle="Grup bulunamadı"
        emptyHint="Seçili filtrelerle eşleşen hesap grubu yok."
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
        title="Hesap Grubu"
        description={detail ? `${detail.member_count} hesap · ${detail.reason}` : undefined}
        width="max-w-2xl"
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
                const out = await postGroup("reject", detail.id);
                if (out.ok) setDetail(null);
                toast[out.ok ? "success" : "error"](out.message);
              }}
              className="h-10 rounded-lg border border-line bg-surface px-4 text-sm font-medium text-fg-secondary transition-colors hover:bg-fill-1"
            >
              Reddet
            </button>
            <button
              type="button"
              onClick={async () => {
                if (!detail) return;
                const out = await postGroup("confirm", detail.id);
                if (out.ok) setDetail(null);
                toast[out.ok ? "success" : "error"](out.message);
              }}
              className="h-10 rounded-lg bg-danger px-4 text-sm font-semibold text-white transition-colors hover:bg-danger/90"
            >
              Doğrula ve Kısıtla
            </button>
          </>
        }
      >
        {detail && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone="warning">{detail.reason}</Badge>
              <Badge>Güven %{detail.confidence}</Badge>
              <Badge tone={STATUS_TONES[detail.status]}>{detail.status}</Badge>
              <span className="font-mono text-[12.5px] text-fg-muted">{detail.shared}</span>
            </div>
            <div className="overflow-hidden rounded-lg border border-line">
              <table className="w-full text-sm">
                <thead className="bg-sunken">
                  <tr className="text-left text-[12.5px] text-fg-muted">
                    <th className="px-3 py-2 font-medium">Üye</th>
                    <th className="px-3 py-2 text-right font-medium">Bakiye</th>
                    <th className="px-3 py-2 text-right font-medium">Toplam Yatırım</th>
                  </tr>
                </thead>
                <tbody>
                  {detail.members.map((m) => (
                    <tr key={m.username} className="border-t border-line">
                      <td className="px-3 py-2.5">
                        <a href="#" className="font-medium text-primary hover:underline">
                          @{m.username}
                        </a>
                        <span className="ml-1.5 text-[12.5px] text-fg-muted">{m.full_name}</span>
                      </td>
                      <td className="px-3 py-2.5 text-right tabular-nums">{formatTRY(m.balance)}</td>
                      <td className="px-3 py-2.5 text-right tabular-nums">{formatTRY(m.total_deposit)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="text-[12.5px] text-fg-muted">Tespit: {formatDate(detail.created_at)}</p>
          </div>
        )}
      </Modal>
    </div>
  );
}
