"use client";

import { useState } from "react";
import { Download, Filter } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardHeader, Stat } from "@/components/ui/card";
import { DataTable, type Column } from "@/components/ui/data-table";
import { Segment } from "@/components/ui/segment";
import {
  FilterBar,
  FilterField,
  SearchInput,
  DateInput,
  SelectInput,
} from "@/components/ui/filter-bar";
import { formatDateTime, formatNumber, formatTRY } from "@/lib/format";
import { useToast } from "@/components/ui/toast";
import { exportScope } from "@/components/ui/export-actions";
import type { MemberDetailResult, TransactionRow, BetRow, CasinoRow } from "@/lib/data/member-detail";

type Data = MemberDetailResult;

const TXN_STATUS_TONE: Record<string, "success" | "warning" | "danger" | "neutral"> = {
  Onaylandı: "success",
  Beklemede: "warning",
  Reddedildi: "danger",
};

// ── Sekme 2 — Kasa ───────────────────────────────────────────────────

const PERIODS = [
  { value: "today", label: "Bugün" },
  { value: "7", label: "7 gün" },
  { value: "30", label: "30 gün" },
  { value: "all", label: "Tümü" },
];

const MOVEMENT_KINDS = [
  { value: "all", label: "Tümü" },
  { value: "Yatırım", label: "Yatırım" },
  { value: "Çekim", label: "Çekim" },
  { value: "Bonus", label: "Bonus" },
  { value: "Düzeltme", label: "Düzeltme" },
];

export function KasaTab({ data }: { data: Data }) {
  const [period, setPeriod] = useState("30");
  const [kind, setKind] = useState("all");
  const k = data.kasa;

  const movements = k.movements.filter((m) => kind === "all" || m.kind === kind);

  return (
    <div className="space-y-4">
      {/* Dönem */}
      <div className="flex flex-wrap items-end gap-3">
        <div className="w-full max-w-xs">
          <Segment options={PERIODS} value={period} onChange={setPeriod} label="Dönem" />
        </div>
        <div className="pb-1.5 text-[13px] text-fg-muted">
          {period === "all" ? "Tüm zamanlar" : `Son ${period === "today" ? "1 gün" : period + " gün"}`}
        </div>
      </div>

      {/* Kasa özeti */}
      <Card>
        <CardHeader title="Kasa özeti" />
        <div className="grid gap-3 grid-cols-2 sm:grid-cols-3 lg:grid-cols-5">
          <Stat label="Onaylı yatırım" value={formatTRY(k.approvedDeposit)} sub={`${data.transactions.filter((t) => t.kind === "Yatırım" && t.status === "Onaylandı").length} işlem`} />
          <Stat label="Onaylı çekim" value={formatTRY(k.approvedWithdrawal)} sub={`${data.transactions.filter((t) => t.kind === "Çekim" && t.status === "Onaylandı").length} işlem`} />
          <Stat label="Net kasa" value={formatTRY(k.net)} sub="yatırım − çekim" />
          <Stat label="Verilen bonus" value={formatTRY(k.grantedBonus)} />
          <Stat label="Bekleyen çekim" value={formatTRY(k.pendingWithdrawal)} />
          <Stat label="Reddedilen çekim" value={formatTRY(k.rejectedWithdrawal)} />
          <Stat label="Bekleyen yatırım" value={formatTRY(k.pendingDeposit)} />
          <Stat label="Reddedilen yatırım" value={formatTRY(k.rejectedDeposit)} />
          <Stat label="Düzeltme (+)" value={formatTRY(k.correctionPlus)} />
          <Stat label="Düzeltme (−)" value={formatTRY(k.correctionMinus)} />
        </div>
      </Card>

      <div className="grid gap-4 lg:grid-cols-2">
        {/* Casino & Slot */}
        <Card>
          <CardHeader title="Casino & Slot özeti" />
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            <MiniStat label="Bahis adedi" value={formatNumber(k.casino.bets)} />
            <MiniStat label="Toplam bahis" value={formatTRY(k.casino.stake)} />
            <MiniStat label="Toplam kazanç" value={formatTRY(k.casino.win)} />
            <MiniStat label="Kazanan bahis" value={formatNumber(k.casino.winners)} />
            <MiniStat label="En büyük kazanç" value={formatTRY(k.casino.biggest)} />
            <MiniStat label="Site kazancı (GGR)" value={formatTRY(k.casino.ggr)} />
          </div>
        </Card>

        {/* Spor Bahisleri */}
        <Card>
          <CardHeader title="Spor Bahisleri özeti" />
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            <MiniStat label="Bahis adedi" value={formatNumber(k.sports.bets)} />
            <MiniStat label="Toplam bahis" value={formatTRY(k.sports.stake)} />
            <MiniStat label="Toplam kazanç" value={formatTRY(k.sports.win)} />
            <MiniStat label="Kazanan bahis" value={formatNumber(k.sports.winners)} />
            <MiniStat label="En büyük kazanç" value={formatTRY(k.sports.biggest)} />
            <MiniStat label="Site kazancı (GGR)" value={formatTRY(k.sports.ggr)} />
          </div>
        </Card>
      </div>

      {/* Oynanan oyunlar */}
      <Card>
        <CardHeader title="Oynanan oyunlar" description="Bu dönemde en çok oynanan oyunlar" />
        <DataTable
          columns={playedColumns}
          rows={k.games}
          rowKey={(r) => r.id}
          emptyTitle="Bu dönemde oynanan oyun yok"
          emptyHint="Seçili dönemde üyeye ait casino turu bulunamadı."
        />
      </Card>

      {/* Kasa hareketleri */}
      <Card>
        <CardHeader
          title="Kasa hareketleri"
          action={
            <div className="w-full max-w-[480px]">
              <Segment options={MOVEMENT_KINDS} value={kind} onChange={setKind} />
            </div>
          }
        />
        <DataTable
          columns={movementColumns}
          rows={movements}
          rowKey={(r) => r.id}
          emptyTitle="Kasa hareketi yok"
          emptyHint="Bu hareket türünde kayıt bulunamadı."
        />
      </Card>
    </div>
  );
}

// ── Sekme 3 — İşlemler ───────────────────────────────────────────────

export function TransactionsTab({ data }: { data: Data }) {
  const toast = useToast();
  const [type, setType] = useState("all");
  const [status, setStatus] = useState("all");
  const [asset, setAsset] = useState("all");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");

  const rows = data.transactions.filter((t) => {
    if (type !== "all" && t.kind !== type) return false;
    if (status !== "all" && t.status !== status) return false;
    if (asset !== "all" && t.asset !== asset) return false;
    if (from && t.created_at.slice(0, 10) < from) return false;
    if (to && t.created_at.slice(0, 10) > to) return false;
    return true;
  });

  return (
    <div className="space-y-4">
      <FilterBar>
        <FilterField label="Tip">
          <SelectInput
            value={type}
            onChange={setType}
            options={[
              { value: "all", label: "Tümü" },
              { value: "Yatırım", label: "Yatırım" },
              { value: "Çekim", label: "Çekim" },
              { value: "Düzeltme", label: "Düzeltme" },
              { value: "Bonus", label: "Bonus" },
            ]}
          />
        </FilterField>
        <FilterField label="Durum">
          <SelectInput
            value={status}
            onChange={setStatus}
            options={[
              { value: "all", label: "Tümü" },
              { value: "Beklemede", label: "Beklemede" },
              { value: "Onaylandı", label: "Onaylandı" },
              { value: "Reddedildi", label: "Reddedildi" },
            ]}
          />
        </FilterField>
        <FilterField label="Varlık">
          <SelectInput
            value={asset}
            onChange={setAsset}
            options={[
              { value: "all", label: "Tümü" },
              { value: "USDT", label: "USDT" },
              { value: "TRY", label: "TRY" },
            ]}
          />
        </FilterField>
        <FilterField label="Başlangıç">
          <DateInput value={from} onChange={setFrom} />
        </FilterField>
        <FilterField label="Bitiş">
          <DateInput value={to} onChange={setTo} />
        </FilterField>
        <FilterField label=" " className="self-end">
          <button
            type="button"
            onClick={() => toast.success(`${rows.length} işlem filtreye göre listelendi.`)}
            className="inline-flex h-10 items-center gap-1.5 rounded-lg bg-primary px-4 text-sm font-medium text-primary-fg transition-colors hover:bg-primary-hover"
          >
            <Filter className="size-4" /> Filtrele
          </button>
        </FilterField>
      </FilterBar>

      <div className="flex items-center justify-between">
        <span className="text-[13px] text-fg-muted">{rows.length} işlem</span>
        <span className="text-[13px] text-fg-muted">
          Net: {formatTRY(rows.reduce((s, t) => s + (t.kind === "Çekim" ? -t.amount : t.amount), 0))}
        </span>
      </div>

      <DataTable
        columns={transactionColumns}
        rows={rows}
        rowKey={(r) => r.id}
        emptyTitle="İşlem bulunamadı"
        emptyHint="Seçili filtrelerle eşleşen işlem kaydı yok."
      />
    </div>
  );
}

// ── Sekme 4 — Bahisler ───────────────────────────────────────────────

export function BetsTab({ data }: { data: Data }) {
  const toast = useToast();
  const [q, setQ] = useState("");
  const [provider, setProvider] = useState("all");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");

  const rows = data.sportsBets.filter((b) => {
    if (q && !b.coupon.toLowerCase().includes(q.toLowerCase())) return false;
    if (from && b.created_at.slice(0, 10) < from) return false;
    if (to && b.created_at.slice(0, 10) > to) return false;
    return true;
  });

  return (
    <div className="space-y-4">
      <FilterBar>
        <FilterField label="Ara" className="min-w-[220px] flex-1">
          <SearchInput value={q} onChange={setQ} placeholder="Sağlayıcı, işlem ID…" />
        </FilterField>
        <FilterField label="Sağlayıcı">
          <SelectInput
            value={provider}
            onChange={setProvider}
            options={[
              { value: "all", label: "Tümü" },
              { value: "sportradar", label: "Sportradar" },
              { value: "betbuilder", label: "BetBuilder" },
            ]}
          />
        </FilterField>
        <FilterField label="Başlangıç">
          <DateInput value={from} onChange={setFrom} />
        </FilterField>
        <FilterField label="Bitiş">
          <DateInput value={to} onChange={setTo} />
        </FilterField>
        <FilterField label=" " className="self-end">
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => toast.success(`${rows.length} bahis filtreye göre listelendi.`)}
              className="inline-flex h-10 items-center gap-1.5 rounded-lg bg-primary px-4 text-sm font-medium text-primary-fg transition-colors hover:bg-primary-hover"
            >
              <Filter className="size-4" /> Filtrele
            </button>
            <button
              type="button"
              onClick={() => {
                if (exportScope("bahisler", "excel")) toast.success("Bahisler Excel olarak indirildi.");
                else toast.error("İndirilecek tablo bulunamadı.");
              }}
              className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-line bg-surface px-3 text-sm font-medium text-fg-secondary transition-colors hover:bg-fill-1"
            >
              <Download className="size-4" /> Excel&apos;e Aktar
            </button>
          </div>
        </FilterField>
      </FilterBar>

      <div className="text-[13px] text-fg-muted">
        {rows.length} tur · {rows.length} ham kayıt
      </div>

      <DataTable
        columns={betColumns}
        rows={rows}
        rowKey={(r) => r.id}
        emptyTitle="Bahis kaydı bulunamadı"
        emptyHint="Filtreleri genişletmeyi deneyin."
      />
    </div>
  );
}

// ── Sekme 5 — Casino ─────────────────────────────────────────────────

const CASINO_SEGMENTS = [
  { value: "all", label: "Casino (Tümü)" },
  { value: "Slot", label: "Slot" },
  { value: "Canlı", label: "Canlı" },
];

export function CasinoTab({ data }: { data: Data }) {
  const toast = useToast();
  const [seg, setSeg] = useState("all");
  const [q, setQ] = useState("");
  const [provider, setProvider] = useState("all");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");

  const rows = data.casinoBets.filter((b) => {
    if (seg !== "all" && b.kind !== seg) return false;
    if (q && !b.game.toLowerCase().includes(q.toLowerCase())) return false;
    if (provider !== "all" && b.provider !== provider) return false;
    if (from && b.created_at.slice(0, 10) < from) return false;
    if (to && b.created_at.slice(0, 10) > to) return false;
    return true;
  });

  const providers = Array.from(new Set(data.casinoBets.map((b) => b.provider)));

  return (
    <div className="space-y-4">
      <div className="w-full max-w-md">
        <Segment options={CASINO_SEGMENTS} value={seg} onChange={setSeg} />
      </div>

      <FilterBar>
        <FilterField label="Ara" className="min-w-[200px] flex-1">
          <SearchInput value={q} onChange={setQ} placeholder="Oyun ara…" />
        </FilterField>
        <FilterField label="Sağlayıcı">
          <SelectInput
            value={provider}
            onChange={setProvider}
            options={[
              { value: "all", label: "Tümü" },
              ...providers.map((p) => ({ value: p, label: p })),
            ]}
          />
        </FilterField>
        <FilterField label="Oyun türü">
          <SelectInput
            value="all"
            onChange={() => {}}
            options={[
              { value: "all", label: "Tümü" },
              { value: "slot", label: "Slot" },
              { value: "live", label: "Canlı" },
            ]}
          />
        </FilterField>
        <FilterField label="Başlangıç">
          <DateInput value={from} onChange={setFrom} />
        </FilterField>
        <FilterField label="Bitiş">
          <DateInput value={to} onChange={setTo} />
        </FilterField>
        <FilterField label=" " className="self-end">
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => toast.success(`${rows.length} tur filtreye göre listelendi.`)}
              className="inline-flex h-10 items-center gap-1.5 rounded-lg bg-primary px-4 text-sm font-medium text-primary-fg transition-colors hover:bg-primary-hover"
            >
              <Filter className="size-4" /> Filtrele
            </button>
            <button
              type="button"
              onClick={() => {
                if (exportScope("casino-turlari", "excel")) toast.success("Casino turları Excel olarak indirildi.");
                else toast.error("İndirilecek tablo bulunamadı.");
              }}
              className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-line bg-surface px-3 text-sm font-medium text-fg-secondary transition-colors hover:bg-fill-1"
            >
              <Download className="size-4" /> Excel&apos;e Aktar
            </button>
          </div>
        </FilterField>
      </FilterBar>

      <div className="text-[13px] text-fg-muted">
        {rows.length} tur · {rows.length} ham kayıt
      </div>

      <DataTable
        columns={casinoColumns}
        rows={rows}
        rowKey={(r) => r.id}
        emptyTitle="Bahis kaydı bulunamadı"
        emptyHint="Filtreleri genişletmeyi deneyin."
      />
    </div>
  );
}

// ── Sekme 6 — Çevrim ─────────────────────────────────────────────────

export function TurnoverTab({ data }: { data: Data }) {
  // Günlük çevrim: son 14 gün (casino + spor bahislerinden türetilir)
  const days = Array.from({ length: 14 }, (_, i) => {
    const d = new Date(Date.now() - (13 - i) * 86400000);
    const key = d.toISOString().slice(0, 10);
    const stake =
      data.casinoBets.filter((b) => b.created_at.slice(0, 10) === key).reduce((s, b) => s + b.stake, 0) +
      data.sportsBets.filter((b) => b.created_at.slice(0, 10) === key).reduce((s, b) => s + b.stake, 0);
    return {
      key,
      label: `${String(d.getDate()).padStart(2, "0")}.${String(d.getMonth() + 1).padStart(2, "0")}`,
      stake,
    };
  });
  const maxStake = Math.max(...days.map((d) => d.stake), 1);

  return (
    <div className="space-y-4">
      {/* Son yatırımdan bu yana */}
      <Card>
        <CardHeader title="Son Yatırımdan Bu Yana" />
        <p className="rounded-lg bg-fill-1 p-4 text-[13.5px] text-fg-muted">
          {data.turnover.sinceDeposit ??
            "Üyenin onaylanmış bir yatırımı bulunmuyor."}
        </p>
      </Card>

      {/* Günlük çevrim */}
      <Card>
        <CardHeader title="Günlük Çevrim (Son 14 Gün)" />
        <div className="flex h-40 items-end gap-1.5">
          {days.map((d) => (
            <div key={d.key} className="group flex min-w-0 flex-1 flex-col items-center gap-1">
              <span className="text-[10px] text-fg-faint opacity-0 transition-opacity group-hover:opacity-100">
                {d.stake > 0 ? formatTRY(d.stake, 0) : "0"}
              </span>
              <div
                className="w-full rounded-t bg-primary/70 transition-colors group-hover:bg-primary"
                style={{ height: `${Math.max((d.stake / maxStake) * 100, 2)}%` }}
                title={`${d.label}: ${formatTRY(d.stake)}`}
              />
              <span className="w-full truncate text-center text-[10px] text-fg-faint">
                {d.label}
              </span>
            </div>
          ))}
        </div>
      </Card>

      {/* Haftalık çevrim */}
      <Card>
        <CardHeader title="Haftalık Çevrim (Son 8 Hafta)" />
        <DataTable
          columns={[
            { key: "week", header: "Hafta", render: (r: (typeof data.turnover.weekly)[number]) => r.week },
            { key: "bets", header: "Bahis sayısı", render: (r) => formatNumber(r.bets), align: "right" },
            { key: "turnover", header: "Çevrim", render: (r) => formatTRY(r.turnover), align: "right" },
            { key: "win", header: "Kazanç", render: (r) => formatTRY(r.win), align: "right" },
          ]}
          rows={data.turnover.weekly}
          rowKey={(r) => r.week}
          emptyTitle="Çevrim kaydı yok"
        />
      </Card>

      {/* Sağlayıcı kırılımı */}
      <Card>
        <CardHeader title="Sağlayıcı Kırılımı (Son 90 Gün)" />
        <DataTable
          columns={[
            { key: "provider", header: "Sağlayıcı", render: (r: (typeof data.turnover.providers)[number]) => r.provider },
            { key: "rounds", header: "Tur", render: (r) => formatNumber(r.rounds), align: "right" },
            { key: "stake", header: "Bahis", render: (r) => formatTRY(r.stake), align: "right" },
            { key: "ggr", header: "GGR", render: (r) => formatTRY(r.ggr), align: "right" },
          ]}
          rows={data.turnover.providers}
          rowKey={(r) => r.provider}
          emptyTitle="Sağlayıcı kaydı yok"
        />
      </Card>
    </div>
  );
}

// ── Tablo kolonları ──────────────────────────────────────────────────

function MiniStat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg bg-fill-1 p-3">
      <div className="text-[12.5px] text-fg-muted">{label}</div>
      <div className="mt-1 text-[15px] font-semibold text-fg">{value}</div>
    </div>
  );
}

const playedColumns: Column<MemberDetailResult["kasa"]["games"][number]>[] = [
  { key: "game", header: "Oyun", render: (r) => <span className="font-medium text-fg">{r.game}</span> },
  { key: "provider", header: "Sağlayıcı", render: (r) => r.provider },
  { key: "round", header: "Tur", render: (r) => formatNumber(r.round), align: "right" },
  { key: "stake", header: "Bahis", render: (r) => formatTRY(r.stake), align: "right" },
  { key: "win", header: "Kazanç", render: (r) => formatTRY(r.win), align: "right" },
  {
    key: "net",
    header: "Oyuncu net",
    render: (r) => (
      <span className={r.net >= 0 ? "text-success" : "text-danger"}>{formatTRY(r.net)}</span>
    ),
    align: "right",
  },
  {
    key: "last_played",
    header: "Son oynama",
    render: (r) => <span className="whitespace-nowrap">{formatDateTime(r.last_played)}</span>,
  },
];

const movementColumns: Column<MemberDetailResult["kasa"]["movements"][number]>[] = [
  {
    key: "created_at",
    header: "Tarih",
    render: (r) => <span className="whitespace-nowrap">{formatDateTime(r.created_at)}</span>,
  },
  { key: "kind", header: "Tür", render: (r) => r.kind },
  {
    key: "status",
    header: "Durum",
    render: (r) => <Badge tone={TXN_STATUS_TONE[r.status] ?? "neutral"}>{r.status}</Badge>,
  },
  { key: "method", header: "Yöntem", render: (r) => r.method },
  {
    key: "amount",
    header: "Tutar",
    render: (r) => (
      <span className={r.kind === "Çekim" ? "text-danger" : "text-success"}>
        {r.kind === "Çekim" ? "−" : "+"}
        {formatTRY(r.amount)}
      </span>
    ),
    align: "right",
  },
  {
    key: "balance_after",
    header: "Sonraki bakiye",
    render: (r) => formatTRY(r.balance_after),
    align: "right",
  },
  {
    key: "note",
    header: "Not / Red sebebi",
    render: (r) => <span className="text-fg-muted">{r.note || "—"}</span>,
  },
];

const transactionColumns: Column<TransactionRow>[] = [
  {
    key: "created_at",
    header: "Tarih",
    render: (r) => <span className="whitespace-nowrap">{formatDateTime(r.created_at)}</span>,
  },
  { key: "kind", header: "Tip", render: (r) => r.kind },
  { key: "asset", header: "Varlık", render: (r) => <Badge>{r.asset}</Badge> },
  {
    key: "status",
    header: "Durum",
    render: (r) => <Badge tone={TXN_STATUS_TONE[r.status] ?? "neutral"}>{r.status}</Badge>,
  },
  { key: "amount", header: "Tutar", render: (r) => formatTRY(r.amount), align: "right" },
  {
    key: "try_amount",
    header: "TRY",
    render: (r) => formatTRY(r.try_amount),
    align: "right",
  },
  {
    key: "balance_after",
    header: "Bakiye",
    render: (r) => formatTRY(r.balance_after),
    align: "right",
  },
  {
    key: "note",
    header: "Detay",
    render: (r) => <span className="text-fg-muted">{r.note || "—"}</span>,
  },
];

const betColumns: Column<BetRow>[] = [
  {
    key: "created_at",
    header: "Tarih",
    render: (r) => <span className="whitespace-nowrap">{formatDateTime(r.created_at)}</span>,
  },
  { key: "coupon", header: "Kupon", render: (r) => <span className="font-mono text-[12.5px]">{r.coupon}</span> },
  { key: "type", header: "Tip", render: (r) => r.type },
  { key: "status", header: "Durum", render: (r) => <BetBadge status={r.status} /> },
  { key: "stake", header: "Bahis", render: (r) => formatTRY(r.stake), align: "right" },
  { key: "odds", header: "Oran", render: (r) => formatTRY(r.odds), align: "right" },
  {
    key: "payout",
    header: "Tahmini/Kazanç",
    render: (r) =>
      r.payout > 0 ? (
        <span className="text-success">{formatTRY(r.payout)}</span>
      ) : (
        <span className="text-fg-faint">—</span>
      ),
    align: "right",
  },
];

const casinoColumns: Column<CasinoRow>[] = [
  {
    key: "created_at",
    header: "Tarih",
    render: (r) => <span className="whitespace-nowrap">{formatDateTime(r.created_at)}</span>,
  },
  { key: "kind", header: "Tip", render: (r) => r.kind },
  { key: "provider", header: "Sağlayıcı", render: (r) => r.provider },
  { key: "game", header: "Oyun", render: (r) => <span className="font-medium text-fg">{r.game}</span> },
  {
    key: "stake_win",
    header: "Bahis / Kazanç",
    render: (r) => (
      <span className="whitespace-nowrap">
        {formatTRY(r.stake)} / {formatTRY(r.win)}
      </span>
    ),
    align: "right",
  },
  {
    key: "net",
    header: "Net",
    render: (r) => (
      <span className={r.net >= 0 ? "text-success" : "text-danger"}>{formatTRY(r.net)}</span>
    ),
    align: "right",
  },
  { key: "balance", header: "Bakiye", render: (r) => formatTRY(r.balance), align: "right" },
  {
    key: "round",
    header: "İşlem",
    render: (r) => <span className="font-mono text-[12.5px]">#{r.round}</span>,
    align: "right",
  },
];

function BetBadge({ status }: { status: string }) {
  const tone =
    status === "Kazandı"
      ? "success"
      : status === "Kaybetti"
        ? "danger"
        : status === "Beklemede"
          ? "warning"
          : "neutral";
  return <Badge tone={tone}>{status}</Badge>;
}
