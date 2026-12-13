"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { RefreshCw, ArrowRight, Sparkles } from "lucide-react";
import { Card, CardHeader, Stat } from "@/components/ui/card";
import { Badge, StatusBadge } from "@/components/ui/badge";
import { formatTRY, formatNumber, formatDelta, formatDateTime } from "@/lib/format";
import type { DashboardData } from "@/lib/data/dashboard";

const PERIODS = ["Bugün", "Dün", "Bu hafta", "Bu ay", "Özel"] as const;

export function DashboardView({ data, userName = null }: { data: DashboardData; userName?: string | null }) {
  const [period, setPeriod] = useState<(typeof PERIODS)[number]>("Bugün");
  const [refreshing, setRefreshing] = useState(false);
  const [today, setToday] = useState("");
  const [greeting, setGreeting] = useState("Merhaba");

  useEffect(() => {
    setToday(new Date().toLocaleDateString("tr-TR"));
    const hour = new Date().getHours();
    setGreeting(
      hour < 6 ? "İyi geceler" : hour < 12 ? "Günaydın" : hour < 18 ? "İyi günler" : "İyi akşamlar",
    );
  }, []);

  function refresh() {
    setRefreshing(true);
    window.location.reload();
  }

  const maxCash = Math.max(
    1,
    ...data.cashflow.map((c) => Math.max(c.deposits, c.withdrawals)),
  );

  return (
    <div className="mx-auto max-w-[1440px] space-y-5">
      {/* Başlık + dönem */}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-fg sm:text-2xl">
            {greeting}, {userName ?? "Operatör"}
          </h1>
          <p className="mt-1 text-sm text-fg-muted">
            Günün özeti, bekleyen işler ve finansal akış.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div role="tablist" aria-label="Dönem" className="flex rounded-lg border border-line bg-surface p-1">
            {PERIODS.map((p) => (
              <button
                key={p}
                role="tab"
                aria-selected={period === p}
                onClick={() => setPeriod(p)}
                className={`rounded-md px-2.5 py-1.5 text-[13px] font-medium transition-colors ${
                  period === p ? "bg-fill-3 text-fg" : "text-fg-muted hover:text-fg"
                }`}
              >
                {p}
              </button>
            ))}
          </div>
          <span className="hidden text-sm text-fg-muted sm:block">{today}</span>
          <button
            onClick={refresh}
            className="flex h-9 items-center gap-1.5 rounded-lg border border-line bg-surface px-3 text-[13px] font-medium text-fg-secondary hover:bg-fill-1"
          >
            <RefreshCw className={`size-3.5 ${refreshing ? "animate-spin" : ""}`} />
            Yenile
          </button>
        </div>
      </div>

      {data.isDemo && (
        <div className="flex items-center gap-2 rounded-lg border border-info-soft bg-info-soft px-3.5 py-2.5 text-[13px] text-info">
          <Sparkles className="size-4 shrink-0" />
          Demo veri gösteriliyor — <code className="font-mono">.env.local</code> içindeki
          Supabase anahtarlarını doldurunca gerçek verilere geçer.
        </div>
      )}

      {/* KPI kartları */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Yatırım" value={formatTRY(data.kpi.deposits)} delta="+100%" sub="dünle kıyas" />
        <Stat label="Çekim" value={formatTRY(data.kpi.withdrawals)} delta="+100%" sub="dünle kıyas" />
        <Stat label="Yatırımcı" value={formatNumber(data.kpi.investors)} delta="+100%" sub="dünle kıyas" />
        <Stat label="GGR" value={formatTRY(data.kpi.ggr)} delta="+255,5%" sub="dünle kıyas" />
      </div>

      {/* Nakit akışı + Bekleyen işler */}
      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader
            title="Nakit akışı"
            description="Son 14 gün · günlük onaylanmış hareketler"
            action={
              <div className="flex items-center gap-3 text-[12.5px] text-fg-muted">
                <Legend color="var(--chart-1)" label="Yatırım" />
                <Legend color="var(--chart-2)" label="Çekim" />
                <Legend color="var(--chart-3)" label="GGR" />
              </div>
            }
          />
          <div className="flex gap-4">
            <ul className="hidden shrink-0 flex-col gap-3 sm:flex">
              {(
                [
                  ["Yatırım", data.cashflow.reduce((s, c) => s + c.deposits, 0)],
                  ["Çekim", data.cashflow.reduce((s, c) => s + c.withdrawals, 0)],
                  ["GGR", data.cashflow.reduce((s, c) => s + c.ggr, 0)],
                ] as const
              ).map(([label, value]) => (
                <li key={label}>
                  <div className="text-[12.5px] text-fg-muted">{label}</div>
                  <div className="text-[15px] font-semibold text-fg">{formatTRY(value)}</div>
                </li>
              ))}
            </ul>
            <div className="min-w-0 flex-1">
              <div className="flex h-40 items-end gap-1.5">
                {data.cashflow.map((c) => (
                  <div key={c.day} className="group flex h-full flex-1 items-end justify-center gap-px">
                    <Bar value={c.deposits} max={maxCash} color="var(--chart-1)" />
                    <Bar value={c.withdrawals} max={maxCash} color="var(--chart-2)" />
                    <Bar value={c.ggr} max={maxCash} color="var(--chart-3)" />
                  </div>
                ))}
              </div>
              <div className="mt-2 flex gap-1.5 text-[10.5px] text-fg-faint">
                {data.cashflow.map((c) => (
                  <span key={c.day} className="flex-1 text-center">
                    {c.day}
                  </span>
                ))}
              </div>
            </div>
          </div>
        </Card>

        <Card>
          <CardHeader
            title="Bekleyen işler"
            action={
              <Badge tone="warning">
                {Object.values(data.pending).reduce((s, v) => s + v, 0)} bekleyen
              </Badge>
            }
          />
          <ul className="space-y-2">
            {(
              [
                ["Yatırım talebi", data.pending.deposits, "/deposits"],
                ["Çekim talebi", data.pending.withdrawals, "/withdrawals"],
                ["KYC incelemesi", data.pending.kyc, "/kyc"],
                ["Destek talebi", data.pending.support, "/activity-logs"],
              ] as const
            ).map(([label, count, href]) => (
              <li key={label}>
                <Link
                  href={href}
                  className="flex items-center justify-between rounded-lg border border-line px-3.5 py-3 text-sm transition-colors hover:border-line-strong hover:bg-fill-1"
                >
                  <span className="text-fg-secondary">{label}</span>
                  <span className="flex items-center gap-2">
                    <span
                      className={`flex min-w-6 justify-center rounded-full px-1.5 py-0.5 text-[12px] font-semibold ${
                        count > 0 ? "bg-warning-soft text-warning" : "bg-fill-2 text-fg-faint"
                      }`}
                    >
                      {count}
                    </span>
                    <ArrowRight className="size-3.5 text-fg-faint" />
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </Card>
      </div>

      {/* Anlık durum */}
      <Card>
        <CardHeader title="Anlık durum" description="Kasa ve risk özeti" />
        <div className="grid gap-4 sm:grid-cols-3">
          <MiniStat
            label="Toplam üye bakiyesi"
            sub={`${data.totals.balanceMembers} bakiyeli üye`}
            value={formatTRY(data.totals.memberBalance)}
          />
          <MiniStat
            label="Açık bahis riski"
            sub={`${data.totals.openBets} açık kupon`}
            value={formatTRY(data.totals.openRisk)}
          />
          <MiniStat
            label="Toplam üye"
            sub={`${data.totals.online} oyuncu çevrimiçi`}
            value={formatNumber(data.totals.members)}
          />
        </div>
      </Card>

      {/* Popüler oyunlar + Sağlayıcı payı + Spor risk */}
      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader
            title="En Popüler Oyunlar"
            description="bugün · 37 bahis · 2 oyuncu"
            action={
              <Link href="/casino-games" className="text-[13px] font-medium text-primary hover:underline">
                Katalog
              </Link>
            }
          />
          <div className="mb-4 grid grid-cols-2 gap-3">
            <MiniStat label="Casino Hacmi" value={formatTRY(440.45)} sub="Casino GGR +₺354,47" />
            <MiniStat label="Spor Hacmi" value={formatTRY(0)} sub="Spor GGR ₺0,00" />
          </div>
          <ul className="divide-y divide-line">
            {data.topGames.map((g) => (
              <li key={g.rank} className="flex items-center gap-3 py-2.5">
                <span className="w-4 shrink-0 text-[13px] font-medium text-fg-faint">{g.rank}</span>
                <span className="flex size-8 shrink-0 items-center justify-center rounded-md bg-fill-2 text-[13px] font-bold text-fg-muted">
                  {g.name.charAt(0).toUpperCase()}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="truncate text-[13.5px] font-medium text-fg">{g.name}</div>
                  <div className="flex items-center gap-1.5 text-[12px] text-fg-muted">
                    <span>{g.provider}</span>
                    <span>·</span>
                    <span>{g.category}</span>
                  </div>
                </div>
                <div className="hidden text-right text-[12.5px] text-fg-muted sm:block">
                  {g.bets} bahis · {g.players} oyuncu
                  <div className="text-fg-faint">RTP %{g.rtp}</div>
                </div>
                <div className="w-24 shrink-0 text-right">
                  <div className="text-[13.5px] font-semibold text-fg">{formatTRY(g.volume)}</div>
                  <div
                    className={`text-[12.5px] ${g.ggr < 0 ? "text-danger" : "text-success"}`}
                  >
                    {formatDelta(g.ggr)} GGR
                  </div>
                </div>
              </li>
            ))}
          </ul>
        </Card>

        <div className="space-y-4">
          <Card>
            <CardHeader title="Sağlayıcı Payı" description="casino hacminin %'si" />
            <ul className="space-y-3">
              {data.providerShare.map((p) => (
                <li key={p.name}>
                  <div className="mb-1 flex items-center justify-between text-[13px]">
                    <span className="font-medium text-fg">{p.name}</span>
                    <span className="text-fg-muted">
                      %{p.share} ·{" "}
                      <span className={p.ggr < 0 ? "text-danger" : "text-success"}>
                        {formatDelta(p.ggr)}
                      </span>
                    </span>
                  </div>
                  <div className="h-1.5 overflow-hidden rounded-full bg-fill-2">
                    <div
                      className="h-full rounded-full bg-primary"
                      style={{ width: `${Math.max(2, p.share)}%` }}
                    />
                  </div>
                  <div className="mt-0.5 text-[11.5px] text-fg-faint">{p.games} oyun</div>
                </li>
              ))}
            </ul>
          </Card>

          <Card>
            <CardHeader
              title="Spor · Açık Risk"
              action={
                <Link href="/sports-bets" className="text-[13px] font-medium text-primary hover:underline">
                  Kuponlar
                </Link>
              }
            />
            <div className="grid grid-cols-2 gap-3">
              <MiniStat label="Yatırılan" value={formatTRY(40)} />
              <MiniStat label="Olası ödeme" value={formatTRY(0)} />
            </div>
            <p className="mt-3 rounded-lg bg-sunken px-3 py-2.5 text-[13px] text-fg-muted">
              Şu anda açık spor kuponu yok.
            </p>
          </Card>
        </div>
      </div>

      {/* Son 7 gün */}
      <Card>
        <CardHeader title="Son 7 gün" />
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
          <MiniStat label="Yatırım" value={formatTRY(data.last7.deposits)} />
          <MiniStat label="Çekim" value={formatTRY(data.last7.withdrawals)} />
          <MiniStat label="Bahis hacmi" value={formatTRY(data.last7.volume)} />
          <MiniStat label="GGR" value={formatTRY(data.last7.ggr)} />
        </div>
      </Card>

      {/* Son hareketler */}
      <Card padded={false}>
        <div className="flex items-center justify-between p-4 pb-0 sm:p-5 sm:pb-0">
          <CardHeader
            title="Son hareketler"
            description="En yeni yatırım, çekim ve kayıtlar"
            className="mb-0"
          />
          <span className="shrink-0 rounded-full bg-fill-2 px-2.5 py-1 text-[12px] text-fg-muted">
            Her dakika yenilenir
          </span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] text-sm">
            <thead>
              <tr className="border-b border-line text-left text-[12.5px] text-fg-muted">
                <th className="px-5 py-2.5 font-medium">İşlem</th>
                <th className="px-5 py-2.5 font-medium">Üye</th>
                <th className="px-5 py-2.5 font-medium">Özet</th>
                <th className="px-5 py-2.5 font-medium">Durum</th>
                <th className="px-5 py-2.5 text-right font-medium">Zaman</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {data.recent.map((r) => (
                <tr key={r.id} className="transition-colors hover:bg-fill-1">
                  <td className="px-5 py-3">
                    <span className="font-medium text-fg-secondary">{actionLabel(r.action)}</span>
                  </td>
                  <td className="px-5 py-3 text-fg-secondary">
                    {r.target?.startsWith("@") ? (
                      r.target
                    ) : (
                      <span className="text-fg-muted">—</span>
                    )}
                  </td>
                  <td className="max-w-[320px] truncate px-5 py-3 text-fg-muted">{r.summary}</td>
                  <td className="px-5 py-3">
                    <StatusBadge status={statusFor(r.action)} />
                  </td>
                  <td className="whitespace-nowrap px-5 py-3 text-right text-[13px] text-fg-muted">
                    {formatDateTime(r.created_at)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}

function Legend({ color, label }: { color: string; label: string }) {
  return (
    <span className="flex items-center gap-1.5">
      <span className="size-2.5 rounded-[3px]" style={{ background: color }} />
      {label}
    </span>
  );
}

function Bar({ value, max, color }: { value: number; max: number; color: string }) {
  const h = Math.max(value > 0 ? 4 : 1, (value / max) * 100);
  return (
    <div
      className="w-full max-w-[7px] rounded-t-[2px] transition-opacity hover:opacity-80"
      style={{ height: `${h}%`, background: color, opacity: value > 0 ? 1 : 0.15 }}
      title={formatTRY(value)}
    />
  );
}

function MiniStat({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div className="rounded-lg bg-sunken px-3.5 py-3">
      <div className="text-[12.5px] text-fg-muted">{label}</div>
      <div className="mt-0.5 text-lg font-semibold tracking-tight text-fg">{value}</div>
      {sub && <div className="mt-0.5 text-[12px] text-fg-faint">{sub}</div>}
    </div>
  );
}

function actionLabel(action: string): string {
  const map: Record<string, string> = {
    "withdrawal.approve": "Çekim",
    "withdrawal.reject": "Çekim Talebi",
    "deposit.approve": "Yatırım",
    "deposit.reject": "Yatırım",
    "balance.correction": "Manuel Düzeltme",
    "member.note": "Not",
  };
  return map[action] ?? action;
}

function statusFor(action: string): string {
  if (action.endsWith(".approve")) return "approved";
  if (action.endsWith(".reject")) return "rejected";
  return "pending";
}
