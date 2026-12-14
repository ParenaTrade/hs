"use client";

import { useState } from "react";
import { Headphones, Filter } from "lucide-react";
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
import { SUPPORT_CATEGORIES, type SupportQuery, type SupportResult, type SupportTicket } from "@/lib/data/support";

const DEFAULTS: Record<string, string> = {
  status: "all",
  category: "all",
  from: "",
  to: "",
  q: "",
  page: "1",
  size: "20",
};

const STATUS_TONES: Record<string, "info" | "warning" | "neutral"> = {
  "Açık": "info",
  "Yanıt Bekliyor": "warning",
  "Kapalı": "neutral",
};

export function SupportView({ query, result }: { query: SupportQuery; result: SupportResult }) {
  const { values, set, apply, reset, patch } = useFilters(DEFAULTS);
  const toast = useToast();
  const [detail, setDetail] = useState<SupportTicket | null>(null);
  const [reply, setReply] = useState("");
  const [busy, setBusy] = useState(false);

  const callSupport = async (payload: Record<string, unknown>, okMsg: string) => {
    setBusy(true);
    try {
      const res = await fetch("/api/admin/support", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        toast.error(data.error ?? "İşlem başarısız oldu.");
        return false;
      }
      toast.success(okMsg);
      window.setTimeout(() => window.location.reload(), 600);
      return true;
    } catch {
      toast.error("Bağlantı hatası, tekrar deneyin.");
      return false;
    } finally {
      setBusy(false);
    }
  };

  const columns: Column<SupportTicket>[] = [
    {
      key: "last_message",
      header: "Son mesaj",
      render: (r) => (
        <span className="block max-w-[280px] truncate text-fg-secondary">
          {r.unread && <span className="mr-1.5 inline-block size-2 rounded-full bg-info align-middle" />}
          {r.last_message}
        </span>
      ),
    },
    {
      key: "username",
      header: "Üye",
      render: (r) => (
        <a
          href={r.member_id ? `/users/${r.member_id}` : "#"}
          className="font-medium text-primary hover:underline"
        >
          @{r.username}
        </a>
      ),
    },
    { key: "subject", header: "Konu", render: (r) => <span className="font-medium text-fg">{r.subject}</span> },
    { key: "category", header: "Kategori", render: (r) => <Badge>{r.category}</Badge> },
    {
      key: "status",
      header: "Durum",
      render: (r) => <Badge tone={STATUS_TONES[r.status] ?? "neutral"}>{r.status}</Badge>,
    },
    {
      key: "created_at",
      header: "Oluşturulma",
      render: (r) => <span className="whitespace-nowrap">{formatDateTime(r.created_at)}</span>,
    },
    {
      key: "actions",
      header: "Detay",
      render: (r) => (
        <button
          type="button"
          onClick={() => {
            setDetail(r);
            setReply("");
          }}
          className="rounded-md px-2 py-1 text-[12.5px] font-medium text-primary hover:bg-primary-soft"
        >
          Görüntüle
        </button>
      ),
    },
  ];

  return (
    <div className="space-y-4">
      <PageHeader
        icon={Headphones}
        title="Destek Talepleri"
        count={result.total}
        countLabel="talep"
        description="Üyelerden gelen destek talepleri — kategori, durum ve tarih kırılımı."
      />

      <div className="max-w-3xl">
        <Segment
          value={query.status ?? "all"}
          onChange={(v) => patch({ status: v, page: "1" })}
          options={[
            { value: "all", label: `Tümü (${result.counts.all})` },
            { value: "open", label: `Açık (${result.counts.open})` },
            { value: "waiting", label: `Yanıt Bekliyor (${result.counts.waiting})` },
            { value: "closed", label: `Kapalı (${result.counts.closed})` },
          ]}
        />
      </div>

      <form onSubmit={(e) => { e.preventDefault(); apply(); }}>
        <FilterBar onReset={reset}>
          <FilterField label="Kategori" className="w-full sm:w-48">
            <SelectInput
              value={values.category}
              onChange={(v) => set("category", v)}
              options={[
                { value: "all", label: "Tüm kategoriler" },
                ...SUPPORT_CATEGORIES.map((c) => ({ value: c, label: c })),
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
            <SearchInput value={values.q} onChange={(v) => set("q", v)} placeholder="Üye, konu, mesaj…" />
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
        emptyTitle="Destek talebi bulunamadı"
        emptyHint="Seçili filtrelerle eşleşen talep yok."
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
        title={detail ? `Talep #${detail.ticket_no ?? detail.id.slice(0, 8)}` : ""}
        description={detail?.subject}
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
              disabled={busy || detail?.status === "Kapalı"}
              onClick={() =>
                void callSupport(
                  { action: "close", ticketId: detail?.id },
                  "Talep kapatıldı.",
                ).then((ok) => ok && setDetail(null))
              }
              className="h-10 rounded-lg border border-danger px-4 text-sm font-medium text-danger transition-colors hover:bg-danger-soft disabled:opacity-50"
            >
              Talebi Kapat
            </button>
            <button
              type="button"
              onClick={() =>
                void callSupport(
                  { action: "reply", ticketId: detail?.id, message: reply },
                  "Yanıt üye talebine işlendi.",
                ).then((ok) => ok && setDetail(null))
              }
              disabled={!reply.trim() || busy}
              className="h-10 rounded-lg bg-primary px-4 text-sm font-semibold text-primary-fg transition-colors hover:bg-primary-hover disabled:opacity-50"
            >
              {busy ? "Gönderiliyor…" : "Yanıt Gönder"}
            </button>
          </>
        }
      >
        {detail && (
          <div className="space-y-4">
            <DetailRows
              rows={[
                ["Üye", `@${detail.username}`],
                ["Kategori", detail.category],
                ["Durum", detail.status],
                ["Oluşturulma", formatDateTime(detail.created_at)],
              ]}
            />
            <div>
              <div className="mb-1.5 text-[13px] font-medium text-fg-secondary">Son mesaj</div>
              <p className="rounded-lg bg-sunken px-3.5 py-3 text-[13.5px] leading-relaxed text-fg">
                {detail.last_message}
              </p>
            </div>
            <div>
              <label
                htmlFor="support-reply"
                className="mb-1.5 block text-[13px] font-medium text-fg-secondary"
              >
                Yanıtınız
              </label>
              <textarea
                id="support-reply"
                rows={3}
                value={reply}
                onChange={(e) => setReply(e.target.value)}
                placeholder="Üyeye gönderilecek yanıt…"
                className="w-full rounded-lg border border-line bg-surface px-3 py-2 text-sm text-fg outline-none transition-colors placeholder:text-fg-faint focus:border-primary focus:ring-2 focus:ring-primary-ring"
              />
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
