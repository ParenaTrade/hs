"use client";

// Heraklesbet ön yüz bölüm sayfası — /front/[section].
// Tüm sayfalar FrontShell (ticker/üst bar/menü/footer/destek/alt bar) kullanır;
// burada bölüm türüne göre içerik blokları render edilir.

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, Check, ChevronDown, ChevronRight, Copy, Play } from "lucide-react";
import {
  BINGO_ROOMS,
  CASINO_TABLES,
  DEMO_ESPORT,
  DEMO_LEAGUES,
  DEMO_LIVE,
  ESPORT_TABS,
  MINI_GAMES,
  OTHER_GAMES,
  PROMOTIONS,
  SLOT_GAMES,
  SLOT_PROVIDERS,
  SPECIAL_ODDS,
  SPORT_TABS,
  VIRTUAL_GAMES,
  type FrontSection,
} from "@/lib/front-sections";
import { INFO_PAGE_SLUGS } from "@/lib/info-pages";
import { usePlayGate } from "@/hooks/use-member-session";
import { useFront, type SlipItem } from "../shell";

/* ── Köprü ─────────────────────────────────────────────────────────── */

/** Bölüm gövdesi — kabuk (FrontShell) sayfanın içinde, bu içerik Suspense altında akar. */
export function SectionBody({ section }: { section: FrontSection }) {
  const { go } = useFront();
  return (
    <>
      {/* Sayfa başlığı */}
      <section>
        <nav className="mb-2 flex items-center gap-1.5 text-[12.5px] text-[#7e97bd]">
          <Link href="/front" className="transition-colors hover:text-[#33e0f2]">
            Ana Sayfa
          </Link>
          <span>/</span>
          <span className="text-[#9db4d4]">{section.title}</span>
        </nav>
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <div className="text-[12px] font-black tracking-[0.25em] text-[#33e0f2]">{section.kicker}</div>
            <h1 className="mt-1 text-3xl font-black leading-tight sm:text-4xl">{section.title}</h1>
            <p className="mt-2 max-w-2xl text-sm text-[#9db4d4] sm:text-[15px]">{section.lead}</p>
          </div>
          {section.cta && (
            <button
              type="button"
              onClick={() => go(section.cta!.route)}
              className="inline-flex h-10 items-center gap-2 rounded-[5px] bg-[#33e0f2] px-5 text-sm font-bold text-[#061224] transition-colors hover:bg-[#5feaf8]"
            >
              {section.cta.label} <ArrowRight className="size-4" />
            </button>
          )}
        </div>
      </section>

      {section.kind === "odds" && <OddsBlock section={section} />}
      {section.kind === "live" && <OddsBlock section={section} live />}
      {section.kind === "special" && (
        <>
          <FeatureGrid features={section.features} />
          <SpecialBlock />
        </>
      )}
      {section.kind === "virtual" && <VirtualBlock />}
      {section.kind === "casino" && <CasinoBlock section={section} />}
      {section.kind === "livecasino" && <LiveCasinoBlock />}
      {section.kind === "promo" && <PromoBlock />}
      {section.kind === "minigames" && <MinigamesBlock />}
      {section.kind === "manager" && <ManagerBlock section={section} />}
      {section.kind === "info" && (
        <>
          {section.slug === "about" && <InfoPagesNav />}
          <InfoBlock section={section} />
        </>
      )}
    </>
  );
}

/** Hakkımızda alt sayfa menüsü — /front/info/[slug]. */
function InfoPagesNav() {
  return (
    <section className="rounded-xl border border-[#1c3a5e] bg-[#0d2142] p-4">
      <h2 className="mb-3 text-[15px] font-bold text-[#e8b84b]">Hakkımızda Alt Sayfaları</h2>
      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
        {INFO_PAGE_SLUGS.map((p) => (
          <Link
            key={p.slug}
            href={`/front/info/${p.slug}`}
            className="group flex items-center justify-between gap-2 rounded-lg border border-[#1c3a5e] bg-[#0a1a30] px-3.5 py-3 text-[13.5px] text-[#9db4d4] transition-colors hover:border-[#33e0f2] hover:text-white"
          >
            <span className="truncate">{p.title}</span>
            <ChevronRight className="size-4 shrink-0 text-[#33e0f2] transition-transform group-hover:translate-x-0.5" />
          </Link>
        ))}
      </div>
    </section>
  );
}

/* ── Bahis bloğu (spor / canlı / e-spor) ───────────────────────────── */

function OddsBlock({ section, live = false }: { section: FrontSection; live?: boolean }) {
  const { notify, slip, addSlip } = useFront();
  const isEsport = section.slug === "espor";
  const tabs = isEsport ? ESPORT_TABS : SPORT_TABS;
  const leagues = isEsport ? DEMO_ESPORT : DEMO_LEAGUES;
  const [tab, setTab] = useState(tabs[0]);
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({});
  const [minutes, setMinutes] = useState<Record<string, number>>(() =>
    Object.fromEntries(DEMO_LIVE.map((m) => [m.id, m.minute]))
  );

  // Canlı maç dakikaları ilerler
  useEffect(() => {
    if (!live) return;
    const t = window.setInterval(() => {
      setMinutes((m) => Object.fromEntries(Object.entries(m).map(([k, v]) => [k, v + 1])));
    }, 20000);
    return () => window.clearInterval(t);
  }, [live]);

  const pick = (match: string, pickLabel: string, odd: string) => {
    const item: SlipItem = { id: `${Date.now()}-${odd}`, match, pick: pickLabel, odd };
    addSlip(item);
    notify(`Seçim eklendi: ${match} — ${pickLabel} @${odd} (Kupon: ${slip.length + 1})`);
  };

  const shownLeagues = leagues.filter((l) => l.sport === tab);
  const shownLive = DEMO_LIVE.filter((m) => m.sport === tab);

  return (
    <>
      {/* Spor sekmeleri */}
      <section className="flex gap-2 overflow-x-auto pb-1">
        {tabs.map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => setTab(t)}
            className={`shrink-0 rounded-full px-4 py-2 text-[13px] font-bold transition-colors ${
              tab === t
                ? "bg-[#33e0f2] text-[#061224]"
                : "border border-[#1c3a5e] bg-[#0f2748] text-[#9db4d4] hover:border-[#33e0f2] hover:text-white"
            }`}
          >
            {t}
          </button>
        ))}
      </section>

      <div className="grid gap-4 lg:grid-cols-[1fr_300px]">
        {/* Oran listesi */}
        <div className="space-y-3">
          {live ? (
            shownLive.length === 0 ? (
              <EmptyState text={`“${tab}” için şu an canlı maç yok.`} />
            ) : (
              shownLive.map((m) => (
                <div key={m.id} className="overflow-hidden rounded-xl border border-[#1c3a5e] bg-[#0f2748]">
                  <div className="flex items-center gap-2 border-b border-[#1c3a5e] bg-[#0c2040] px-3 py-2 text-[12px]">
                    <span className="flex items-center gap-1.5 font-bold text-[#ff5a6e]">
                      <span className="size-1.5 animate-pulse rounded-full bg-[#ff5a6e]" /> CANLI
                    </span>
                    <span className="text-[#7e97bd]">
                      {minutes[m.id]}' · {m.league}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-3 px-3 py-3">
                    <div className="min-w-[220px] flex-1">
                      <div className="flex items-center justify-between gap-3 text-sm font-medium">
                        <span>{m.home}</span>
                        <span className="rounded bg-[#1c3a5e] px-2 py-0.5 text-[13px] font-black text-[#e8b84b]">
                          {m.score}
                        </span>
                        <span>{m.away}</span>
                      </div>
                    </div>
                    <div className="flex gap-2">
                      {(["1", "X", "2"] as const).map((lbl, i) => (
                        <OddBtn
                          key={lbl}
                          label={lbl}
                          odd={m.odds[i]}
                          onPick={() => pick(`${m.home} - ${m.away}`, lbl, m.odds[i])}
                        />
                      ))}
                    </div>
                  </div>
                </div>
              ))
            )
          ) : shownLeagues.length === 0 ? (
            <EmptyState text={`“${tab}” için şu an açık maç yok.`} />
          ) : (
            shownLeagues.map((l) => {
              const key = `${l.country}-${l.name}`;
              const open = !collapsed[key];
              return (
                <div key={key} className="overflow-hidden rounded-xl border border-[#1c3a5e] bg-[#0f2748]">
                  <button
                    type="button"
                    onClick={() => setCollapsed((c) => ({ ...c, [key]: !c[key] }))}
                    className="flex w-full items-center gap-2 bg-[#0c2040] px-3 py-2.5 text-left text-[13px] font-bold"
                  >
                    <span className="text-[#e8b84b]">🏆</span>
                    <span className="text-[#7e97bd]">{l.country}</span>
                    <span>{l.name}</span>
                    <span className="ml-auto text-[12px] font-normal text-[#7e97bd]">
                      {l.matches.length} maç
                    </span>
                    <ChevronDown className={`size-4 transition-transform ${open ? "rotate-180" : ""}`} />
                  </button>
                  {open && (
                    <div className="divide-y divide-[#1c3a5e]">
                      {l.matches.map((m) => (
                        <div key={`${m.home}-${m.away}`} className="flex flex-wrap items-center gap-3 px-3 py-2.5">
                          <span className="w-12 text-[12.5px] text-[#7e97bd]">{m.time}</span>
                          <span className="min-w-[200px] flex-1 text-sm font-medium">
                            {m.home} <span className="text-[#5f7ba3]">vs</span> {m.away}
                          </span>
                          <span className="hidden text-[12px] text-[#5f7ba3] sm:block">+{m.markets}</span>
                          <div className="flex gap-2">
                            {(["1", "X", "2"] as const).map((lbl, i) => (
                              <OddBtn
                                key={lbl}
                                label={lbl}
                                odd={m.odds[i]}
                                onPick={() => pick(`${m.home} - ${m.away}`, lbl, m.odds[i])}
                              />
                            ))}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>

        {/* Kupon paneli */}
        <SlipPanel />
      </div>
    </>
  );
}

function OddBtn({ label, odd, onPick }: { label: string; odd: string; onPick: () => void }) {
  if (odd === "—") {
    return (
      <span className="flex h-11 w-14 items-center justify-center rounded-lg bg-[#0a1a30] text-[13px] text-[#3d5573]">
        —
      </span>
    );
  }
  return (
    <button
      type="button"
      onClick={onPick}
      className="flex h-11 w-14 flex-col items-center justify-center rounded-lg border border-transparent bg-[#16345c] transition-all hover:border-[#33e0f2] hover:bg-[#1d4273]"
    >
      <span className="text-[10px] leading-none text-[#9db4d4]">{label}</span>
      <span className="text-[13px] font-black leading-tight text-white">{odd}</span>
    </button>
  );
}

function SlipPanel() {
  const { notify, slip, clearSlip } = useFront();
  const total = slip.reduce((acc, s) => acc * Number(s.odd.replace(",", ".")), 1);
  return (
    <aside className="h-fit rounded-xl border border-[#1c3a5e] bg-[#0f2748] lg:sticky lg:top-4">
      <div className="flex items-center justify-between border-b border-[#1c3a5e] bg-[#0c2040] px-4 py-3">
        <span className="text-[14px] font-black">
          Kuponum <span className="text-[#33e0f2]">({slip.length})</span>
        </span>
        {slip.length > 0 && (
          <button
            type="button"
            onClick={() => {
              clearSlip();
              notify("Kupon temizlendi.");
            }}
            className="text-[12px] text-[#7e97bd] transition-colors hover:text-white"
          >
            Temizle
          </button>
        )}
      </div>
      <div className="space-y-2 p-3">
        {slip.length === 0 ? (
          <p className="py-6 text-center text-[13px] text-[#7e97bd]">
            Kuponunuz boş — oranlara tıklayarak seçim ekleyin.
          </p>
        ) : (
          slip.map((s) => (
            <div key={s.id} className="rounded-lg bg-[#0a1a30] px-3 py-2 text-[12.5px]">
              <div className="truncate text-[#9db4d4]">{s.match}</div>
              <div className="mt-0.5 flex items-center justify-between">
                <span className="font-bold text-[#33e0f2]">{s.pick}</span>
                <span className="font-black text-[#e8b84b]">{s.odd}</span>
              </div>
            </div>
          ))
        )}
        {slip.length > 0 && (
          <div className="flex items-center justify-between border-t border-[#1c3a5e] pt-2 text-[13px]">
            <span className="text-[#9db4d4]">Toplam Oran</span>
            <span className="font-black text-[#e8b84b]">{total.toFixed(2)}</span>
          </div>
        )}
        <button
          type="button"
          disabled={slip.length === 0}
          onClick={() => {
            notify(`Kupon onaylandı (${slip.length} seçim) — demo modda bakiye düşülmez.`);
            clearSlip();
          }}
          className="h-10 w-full rounded-lg bg-[#33e0f2] text-[14px] font-black text-[#061224] transition-colors hover:bg-[#5feaf8] disabled:cursor-not-allowed disabled:bg-[#1c3a5e] disabled:text-[#5f7ba3]"
        >
          Bahsi Onayla
        </button>
      </div>
    </aside>
  );
}

/* ── Özel oranlar ──────────────────────────────────────────────────── */

function SpecialBlock() {
  const { notify, addSlip } = useFront();
  return (
    <>
      <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {SPECIAL_ODDS.map((s) => (
          <div
            key={s.id}
            className="relative overflow-hidden rounded-xl border border-[#e8b84b]/40 bg-[#0f2748] p-4"
          >
            <span className="absolute right-0 top-0 rounded-bl-lg bg-[#e8b84b] px-2.5 py-1 text-[11px] font-black text-[#061224]">
              ÖZEL ORAN
            </span>
            <div className="text-[12px] text-[#7e97bd]">
              {s.league} · {s.time}
            </div>
            <div className="mt-2 text-[15px] font-bold leading-snug">
              {s.home} <span className="text-[#5f7ba3]">vs</span> {s.away}
            </div>
            <div className="mt-3 flex items-end gap-3">
              <span className="text-[15px] text-[#7e97bd] line-through">{s.base}</span>
              <span className="text-3xl font-black text-[#e8b84b]">{s.boosted}</span>
            </div>
            <button
              type="button"
              onClick={() => {
                addSlip({ id: `${Date.now()}-${s.id}`, match: `${s.home} - ${s.away}`, pick: "1", odd: s.boosted });
                notify(`Özel oran eklendi: ${s.boosted} (Kupon)`);
              }}
              className="mt-3 h-9 w-full rounded-lg bg-[#33e0f2] text-[13px] font-black text-[#061224] transition-colors hover:bg-[#5feaf8]"
            >
              Kupona Ekle
            </button>
          </div>
        ))}
      </section>

      <section className="overflow-hidden rounded-xl border border-[#1c3a5e] bg-[#0f2748]">
        <div className="border-b border-[#1c3a5e] bg-[#0c2040] px-4 py-3 text-[14px] font-black">
          Tüm Ligler
        </div>
        <div className="divide-y divide-[#1c3a5e]">
          {DEMO_LEAGUES.map((l) => (
            <Link
              key={`${l.country}-${l.name}`}
              href="/front/sports"
              className="flex items-center gap-3 px-4 py-3 text-sm transition-colors hover:bg-white/5"
            >
              <span className="text-[#e8b84b]">🏆</span>
              <span className="text-[#7e97bd]">{l.country}</span>
              <span className="font-medium">{l.name}</span>
              <span className="ml-auto text-[12px] text-[#5f7ba3]">{l.matches.length} maç</span>
              <ArrowRight className="size-4 text-[#33e0f2]" />
            </Link>
          ))}
        </div>
      </section>
    </>
  );
}

/* ── Kiron — sanal sporlar ─────────────────────────────────────────── */

function VirtualBlock() {
  const { notify } = useFront();
  const { allow } = usePlayGate();
  const [left, setLeft] = useState<number[]>(() => VIRTUAL_GAMES.map((g) => g.seconds));

  useEffect(() => {
    const t = window.setInterval(() => {
      setLeft((arr) => arr.map((v) => (v > 0 ? v - 1 : 180)));
    }, 1000);
    return () => window.clearInterval(t);
  }, []);

  const fmt = (s: number) => `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;

  return (
    <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {VIRTUAL_GAMES.map((g, i) => (
        <div
          key={g.name}
          className="rounded-xl border border-[#1c3a5e] bg-gradient-to-br from-[#123a5a] to-[#0a1f3e] p-5"
        >
          <div className="flex items-start justify-between">
            <span className="text-4xl">{g.emoji}</span>
            <span className="rounded-full bg-[#061224] px-2.5 py-1 text-[12px] font-bold text-[#33e0f2]">
              ▶ {fmt(left[i])}
            </span>
          </div>
          <h3 className="mt-3 text-lg font-black">{g.name}</h3>
          <p className="mt-1 text-[13px] text-[#9db4d4]">{g.desc}</p>
          <button
            type="button"
            onClick={() => allow(() => notify(`${g.name} müsabakası başlatıldı.`))}
            className="mt-4 h-9 w-full rounded-lg bg-[#33e0f2] text-[13px] font-black text-[#061224] transition-colors hover:bg-[#5feaf8]"
          >
            Şimdi Oyna
          </button>
        </div>
      ))}
    </section>
  );
}

/* ── Casino / slot / tombala ızgarası ──────────────────────────────── */

interface GameTile {
  name: string;
  sub: string;
  hot?: boolean;
}

function CasinoBlock({ section }: { section: FrontSection }) {
  const { notify } = useFront();
  const { allow } = usePlayGate();
  const [prov, setProv] = useState("Tümü");

  const baseGames: GameTile[] =
    section.slug === "tombala"
      ? BINGO_ROOMS
      : section.slug === "other"
        ? OTHER_GAMES
        : SLOT_GAMES.map((g) => ({ name: g.name, sub: g.provider, hot: g.hot }));

  const games: GameTile[] =
    section.slug === "slot" && prov !== "Tümü"
      ? SLOT_GAMES.filter((g) => g.provider === prov).map((g) => ({ name: g.name, sub: g.provider, hot: g.hot }))
      : baseGames;

  return (
    <>
      {section.slug === "slot" && (
        <section className="flex gap-2 overflow-x-auto pb-1">
          {SLOT_PROVIDERS.map((p) => (
            <button
              key={p}
              type="button"
              onClick={() => setProv(p)}
              className={`shrink-0 rounded-full px-3.5 py-2 text-[13px] font-bold transition-colors ${
                prov === p
                  ? "bg-[#33e0f2] text-[#061224]"
                  : "border border-[#1c3a5e] bg-[#0f2748] text-[#9db4d4] hover:border-[#33e0f2] hover:text-white"
              }`}
            >
              {p}
            </button>
          ))}
        </section>
      )}

      {games.length === 0 ? (
        <EmptyState text="Bu sağlayıcıda şu an oyun yok." />
      ) : (
        <section className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
          {games.map((g) => (
            <div
              key={g.name}
              className="group relative flex aspect-[3/4] flex-col justify-between overflow-hidden rounded-xl border border-[#1c3a5e] bg-gradient-to-br from-[#1a2f52] to-[#0b1d38] p-3 transition-transform hover:-translate-y-1"
            >
              {g.hot && (
                <span className="absolute right-2 top-2 rounded bg-[#e8b84b] px-1.5 py-0.5 text-[10px] font-black text-[#061224]">
                  POPÜLER
                </span>
              )}
              <div className="flex h-full items-center justify-center text-4xl">🎰</div>
              <div>
                <div className="truncate text-[13px] font-bold leading-tight">{g.name}</div>
                <div className="truncate text-[11.5px] text-[#7e97bd]">{g.sub}</div>
                <button
                  type="button"
                  onClick={() =>
                    allow(() => notify(`${g.name} yükleniyor…`))
                  }
                  className="mt-2 h-8 w-full rounded-lg bg-[#33e0f2] text-[12.5px] font-black text-[#061224] transition-colors hover:bg-[#5feaf8]"
                >
                  Oyna
                </button>
              </div>
            </div>
          ))}
        </section>
      )}
    </>
  );
}

/* ── Canlı casino masaları ─────────────────────────────────────────── */

function LiveCasinoBlock() {
  const { notify } = useFront();
  const { allow } = usePlayGate();
  return (
    <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {CASINO_TABLES.map((t) => (
        <div
          key={t.name}
          className="rounded-xl border border-[#1c3a5e] bg-gradient-to-br from-[#3f1220] to-[#1c0a11] p-5"
        >
          <div className="flex items-center gap-3">
            <span className="flex size-12 items-center justify-center rounded-full bg-black/30 text-2xl">
              {t.emoji}
            </span>
            <div>
              <h3 className="text-[16px] font-black leading-tight">{t.name}</h3>
              <span className="text-[12.5px] text-[#e8b84b]">{t.kind}</span>
            </div>
            <span className="ml-auto flex items-center gap-1.5 text-[12px] text-[#9db4d4]">
              <span className="size-2 rounded-full bg-[#4ade80]" /> Masa doluluk %82
            </span>
          </div>
          <div className="mt-4 flex items-center justify-between">
            <span className="text-[13px] text-[#9db4d4]">Min. bahis: <b className="text-white">{t.min}</b></span>
            <button
              type="button"
              onClick={() => allow(() => notify(`${t.name} masasına bağlanılıyor…`))}
              className="h-9 rounded-lg bg-[#33e0f2] px-4 text-[13px] font-black text-[#061224] transition-colors hover:bg-[#5feaf8]"
            >
              Masaya Katıl
            </button>
          </div>
        </div>
      ))}
    </section>
  );
}

/* ── Promosyonlar ──────────────────────────────────────────────────── */

function PromoBlock() {
  const { go } = useFront();
  const [openId, setOpenId] = useState<string | null>(null);
  return (
    <section className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
      {PROMOTIONS.map((p) => (
        <div key={p.id} className="flex flex-col rounded-xl border border-[#1c3a5e] bg-[#0f2748] p-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <span className="rounded bg-[#33e0f2]/15 px-2 py-1 text-[11px] font-black tracking-wide text-[#33e0f2]">
                {p.tag}
              </span>
              <h3 className="mt-2 text-lg font-black leading-tight">{p.title}</h3>
            </div>
            <span className="flex size-14 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#e8b84b] to-[#b8862a] text-[15px] font-black text-[#061224]">
              {p.badge}
            </span>
          </div>
          <p className="mt-3 flex-1 text-[13.5px] text-[#9db4d4]">{p.desc}</p>

          {openId === p.id && (
            <ul className="mt-3 space-y-1.5 border-t border-[#1c3a5e] pt-3 text-[13px] text-[#7e97bd]">
              {p.conditions.map((c) => (
                <li key={c} className="flex items-start gap-2">
                  <Check className="mt-0.5 size-3.5 shrink-0 text-[#4ade80]" /> {c}
                </li>
              ))}
            </ul>
          )}

          <div className="mt-4 flex gap-2">
            <button
              type="button"
              onClick={() => go("/front/login?mode=register")}
              className="h-9 flex-1 rounded-lg bg-[#33e0f2] text-[13px] font-black text-[#061224] transition-colors hover:bg-[#5feaf8]"
            >
              Katıl
            </button>
            <button
              type="button"
              onClick={() => setOpenId(openId === p.id ? null : p.id)}
              className="h-9 rounded-lg border border-[#1c3a5e] px-4 text-[13px] font-bold text-[#9db4d4] transition-colors hover:border-[#33e0f2] hover:text-white"
            >
              {openId === p.id ? "Gizle" : "Detay"}
            </button>
          </div>
        </div>
      ))}
    </section>
  );
}

/* ── Mini oyunlar (Tapking / Herakles.İO) ──────────────────────────── */

function MinigamesBlock() {
  const { notify } = useFront();
  const { allow } = usePlayGate();
  return (
    <section className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
      {MINI_GAMES.map((g) => (
        <div
          key={g.name}
          className="flex aspect-[4/5] flex-col items-center justify-between rounded-xl border border-[#1c3a5e] bg-gradient-to-br from-[#123057] to-[#0a1a30] p-4 text-center"
        >
          <span className="text-4xl">{g.emoji}</span>
          <div>
            <div className="text-[15px] font-black">{g.name}</div>
            <div className="mt-1 text-[12px] leading-snug text-[#7e97bd]">{g.desc}</div>
            <button
              type="button"
              onClick={() => allow(() => notify(`${g.name} başlatılıyor…`))}
              className="mt-3 h-8 w-full rounded-lg bg-[#33e0f2] text-[12.5px] font-black text-[#061224] transition-colors hover:bg-[#5feaf8]"
            >
              Oyna
            </button>
          </div>
        </div>
      ))}
    </section>
  );
}

/* ── Herakles Manager (video) ──────────────────────────────────────── */

function ManagerBlock({ section }: { section: FrontSection }) {
  const { notify, go } = useFront();
  return (
    <>
      {section.videoUrl && (
        <button
          type="button"
          onClick={() => go(section.videoUrl!)}
          className="group relative flex aspect-video w-full items-center justify-center overflow-hidden rounded-xl border border-[#1c3a5e] bg-[linear-gradient(120deg,#123057,#0a1a30)]"
        >
          <span className="flex size-20 items-center justify-center rounded-full bg-[#33e0f2] text-[#061224] transition-transform group-hover:scale-110">
            <Play className="size-9 fill-current" />
          </span>
          <span className="absolute bottom-4 left-4 flex items-center gap-2 text-[13px] font-bold text-[#9db4d4]">
            Herakles Manager tanıtım videosu — yeni sekmede açılır
          </span>
        </button>
      )}
      <FeatureGrid features={section.features} />
      <section className="flex flex-wrap gap-3">
        <button
          type="button"
          onClick={() => notify("Herakles Manager paneli — demo modda bağlantı yok.")}
          className="h-10 rounded-[5px] bg-[#e8b84b] px-5 text-sm font-black text-[#061224] transition-colors hover:bg-[#f2c966]"
        >
          Panele Git
        </button>
        <button
          type="button"
          onClick={() => notify("İşlem geçmişiniz demo modda boş.")}
          className="h-10 rounded-[5px] border border-[#1c3a5e] px-5 text-sm font-bold text-[#9db4d4] transition-colors hover:border-[#33e0f2] hover:text-white"
        >
          İşlem Geçmişi
        </button>
      </section>
    </>
  );
}

/* ── Bilgi sayfaları ───────────────────────────────────────────────── */

function InfoBlock({ section }: { section: FrontSection }) {
  const { notify, go } = useFront();
  const [openFaq, setOpenFaq] = useState<number | null>(null);

  const copy = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      notify(`Kopyalandı: ${text}`);
    } catch {
      notify(`Kopyalanamadı: ${text}`);
    }
  };

  return (
    <>
      <FeatureGrid features={section.features} />

      {section.list && (
        <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {section.list.map((item) => (
            <div key={item.title} className="rounded-xl border border-[#1c3a5e] bg-[#0f2748] p-4">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-[15px] font-bold">{item.title}</h3>
                {item.note && (
                  <span className="rounded bg-[#33e0f2]/15 px-2 py-0.5 text-[11px] font-black text-[#33e0f2]">
                    {item.note}
                  </span>
                )}
              </div>
              <p className="mt-1 text-[13px] text-[#9db4d4]">{item.meta}</p>
            </div>
          ))}
        </section>
      )}

      {section.table && (
        <section className="overflow-x-auto rounded-xl border border-[#1c3a5e] bg-[#0f2748]">
          <table className="w-full min-w-[560px] text-left text-sm">
            <thead className="bg-[#0c2040] text-[13px] text-[#9db4d4]">
              <tr>
                {section.table.head.map((h) => (
                  <th key={h} className="px-4 py-3 font-bold">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1c3a5e]">
              {section.table.rows.map((r, i) => (
                <tr key={i} className={i === section.table!.rows.length - 1 ? "text-[#e8b84b]" : ""}>
                  {r.map((c, j) => (
                    <td key={j} className={`px-4 py-3 ${j === 0 ? "font-bold text-white" : ""}`}>
                      {c}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}

      {section.channels && (
        <section className="grid gap-3 sm:grid-cols-2">
          {section.channels.map((c) => {
            const external = /^https?:\/\//i.test(c.value);
            return (
              <div
                key={c.label}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#1c3a5e] bg-[#0f2748] p-4"
              >
                <div>
                  <div className="text-[13px] text-[#7e97bd]">{c.label}</div>
                  <div className="text-[15px] font-bold text-white">{c.value}</div>
                </div>
                <div className="flex gap-2">
                  {external && (
                    <button
                      type="button"
                      onClick={() => go(c.value)}
                      className="h-9 rounded-lg bg-[#33e0f2] px-4 text-[13px] font-black text-[#061224] transition-colors hover:bg-[#5feaf8]"
                    >
                      Aç
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => copy(c.value)}
                    aria-label="Kopyala"
                    className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#1c3a5e] text-[#9db4d4] transition-colors hover:border-[#33e0f2] hover:text-white"
                  >
                    <Copy className="size-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </section>
      )}

      {section.referralCode && (
        <section className="rounded-xl border border-[#e8b84b]/40 bg-gradient-to-r from-[#123057] to-[#0a1a30] p-6">
          <div className="text-[13px] text-[#7e97bd]">Davet Kodunuz</div>
          <div className="mt-1 flex flex-wrap items-center gap-3">
            <span className="rounded-lg border border-dashed border-[#e8b84b] px-4 py-2 text-xl font-black tracking-widest text-[#e8b84b]">
              {section.referralCode}
            </span>
            <button
              type="button"
              onClick={() => copy(section.referralCode!)}
              className="flex h-10 items-center gap-2 rounded-lg bg-[#33e0f2] px-4 text-[13px] font-black text-[#061224] transition-colors hover:bg-[#5feaf8]"
            >
              <Copy className="size-4" /> Kodu Kopyala
            </button>
            <button
              type="button"
              onClick={() =>
                copy(`${window.location.origin}/front/login?mode=register&ref=${section.referralCode}`)
              }
              className="h-10 rounded-lg border border-[#1c3a5e] px-4 text-[13px] font-bold text-[#9db4d4] transition-colors hover:border-[#33e0f2] hover:text-white"
            >
              Davet Linkini Kopyala
            </button>
          </div>
        </section>
      )}

      {section.faq && (
        <section className="overflow-hidden rounded-xl border border-[#1c3a5e] bg-[#0f2748]">
          {section.faq.map((f, i) => (
            <div key={f.q} className="border-b border-[#1c3a5e] last:border-0">
              <button
                type="button"
                onClick={() => setOpenFaq(openFaq === i ? null : i)}
                className="flex w-full items-center justify-between gap-3 px-4 py-3.5 text-left text-[14.5px] font-bold"
              >
                {f.q}
                <ChevronDown
                  className={`size-4 shrink-0 text-[#33e0f2] transition-transform ${openFaq === i ? "rotate-180" : ""}`}
                />
              </button>
              {openFaq === i && <p className="px-4 pb-4 text-[13.5px] leading-relaxed text-[#9db4d4]">{f.a}</p>}
            </div>
          ))}
        </section>
      )}
    </>
  );
}

/* ── Ortak bloklar ─────────────────────────────────────────────────── */

function FeatureGrid({ features }: { features?: { title: string; desc: string }[] }) {
  if (!features || features.length === 0) return null;
  return (
    <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {features.map((f) => (
        <div key={f.title} className="rounded-xl border border-[#1c3a5e] bg-[#0f2748] p-4">
          <div className="flex items-center gap-2 text-[15px] font-black">
            <Check className="size-4 text-[#4ade80]" /> {f.title}
          </div>
          <p className="mt-1.5 text-[13px] leading-relaxed text-[#9db4d4]">{f.desc}</p>
        </div>
      ))}
    </section>
  );
}

function EmptyState({ text }: { text: string }) {
  return (
    <div className="rounded-xl border border-dashed border-[#1c3a5e] bg-[#0f2748] px-4 py-10 text-center text-sm text-[#7e97bd]">
      {text}
    </div>
  );
}
