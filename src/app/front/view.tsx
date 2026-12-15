"use client";

// Heraklesbet oyuncu ana sayfası — tüm kabuk (ticker/üst bar/menü/footer/
// destek/alt bar) FrontShell'den gelir; burada yalnızca sayfa içerik blokları var.

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  CirclePlay,
  Crown,
  Download,
  Gamepad2,
  Rocket,
  Smartphone,
  X,
} from "lucide-react";
import { ICON_MAP, useFrontContent, useFrontHome, type SiteHomeSlide } from "@/lib/front-content";
import { routeForLabel } from "@/lib/front-routes";
import { useMemberSession } from "@/hooks/use-member-session";
import { FrontShell, useFront } from "./shell";

/* ── Sabit demo veri ───────────────────────────────────────────────── */

const QUICK_TILES = [
  { title: "Slot Casino", icon: "cherry" as const, from: "#3b1d7a", to: "#1a1147", href: "/front/slot" },
  { title: "Canlı Casino", icon: "spade" as const, from: "#7a1d2e", to: "#3f0f1a", href: "/front/live-casino" },
  { title: "Spor Bahisleri", icon: "trophy" as const, from: "#0f4a33", to: "#06251a", href: "/front/sports" },
  { title: "Canlı Bahisler", icon: "timer" as const, from: "#123f7a", to: "#0a1f47", href: "/front/live" },
  { title: "Diğer Oyunlar", icon: "star" as const, from: "#6b4a0f", to: "#3a2606", href: "/front/other" },
  { title: "Kiron", icon: "gamepad" as const, from: "#0e5a6b", to: "#083340", href: "/front/virtual" },
];

const BIG_WINS = [
  { user: "As***U", amount: "694.920,00 ₺", game: "Big Bass Splash" },
  { user: "Me***S", amount: "245.000,00 ₺", game: "Vampires Lair" },
  { user: "Oz***D", amount: "220.318,00 ₺", game: "Gates of Olympus 1000" },
  { user: "Ya***U", amount: "132.000,00 ₺", game: "Bigger Bass Bonanza" },
  { user: "Ab***T", amount: "124.960,50 ₺", game: "Sweet Bonanza 2500" },
  { user: "Fa***D", amount: "122.100,00 ₺", game: "Clover Gold" },
  { user: "Şa***A", amount: "115.500,00 ₺", game: "VIP 40 Super Hot Bell Link" },
  { user: "Me***O", amount: "112.800,00 ₺", game: "40 Shining Crown Bell Link" },
  { user: "Ve***K", amount: "95.040,00 ₺", game: "Big Bass Amazon Xtreme" },
  { user: "Ra***C", amount: "144.525,00 ₺", game: "Sweet Bonanza" },
  { user: "Um***T", amount: "94.370,00 ₺", game: "The Dog House Dice Show" },
  { user: "İ***B", amount: "81.216,00 ₺", game: "Gates of Olympus Super Scatter" },
  { user: "Ha***C", amount: "70.360,00 ₺", game: "Sweet Bonanza 1000" },
  { user: "Sa***K", amount: "83.380,00 ₺", game: "Starlight Princess 1000" },
  { user: "Mu***T", amount: "60.000,00 ₺", game: "Saray Ruyasi" },
  { user: "Ke***A", amount: "50.016,00 ₺", game: "Sweet Bonanza 2500" },
];

const PROVIDERS = ["VoltEnt", "Pragmatic Play", "Playtech Casino", "Playson", "Endorphina", "Betsoft"];

/* ── Ana görünüm ────────────────────────────────────────────────────── */

export function FrontView() {
  return (
    <FrontShell>
      <FrontHome />
    </FrontShell>
  );
}

function FrontHome() {
  const { notify, go, addSlip } = useFront();
  const [content] = useFrontContent();
  const home = useFrontHome();
  const [slide, setSlide] = useState(0);
  // Madde 9: Oyun başlatma oturum gerektirir — yoksa giriş sayfasına yönlendir.
  const { authed: memberAuthed, loading: sessionLoading } = useMemberSession();

  /* ── Açılış pop-up'ları + giriş modalı (ayar: settings.site_home) ── */

  const [popup, setPopup] = useState<SiteHomeSlide | null>(null);
  const [loginOpen, setLoginOpen] = useState(false);

  const markPopupShown = (id: string) => {
    try {
      const raw = window.sessionStorage.getItem("hb_popups_shown") ?? "[]";
      const arr = JSON.parse(raw) as string[];
      if (!arr.includes(id)) window.sessionStorage.setItem("hb_popups_shown", JSON.stringify([...arr, id]));
    } catch {
      /* oturum deposu yoksa yoksay */
    }
  };

  // Oturum başında sıradaki pop-up'ı aç; kalan yoksa giriş modalını göster.
  useEffect(() => {
    if (sessionLoading) return;
    const isMobile = window.innerWidth < 768;
    let shown: string[] = [];
    try {
      shown = JSON.parse(window.sessionStorage.getItem("hb_popups_shown") ?? "[]") as string[];
    } catch {
      shown = [];
    }
    const pending = home.slides
      .filter((s) => (s.scope === "MOBİL" ? isMobile : !isMobile))
      .filter((s) => !shown.includes(s.id))
      .sort((a, b) => a.order - b.order)[0];
    if (pending) {
      setPopup(pending);
      return;
    }
    if (home.loginModal && !memberAuthed && !window.sessionStorage.getItem("hb_login_modal_shown")) {
      window.sessionStorage.setItem("hb_login_modal_shown", "1");
      setLoginOpen(true);
    }
  }, [home, memberAuthed, sessionLoading]);

  const closePopup = () => {
    if (popup) markPopupShown(popup.id);
    setPopup(null);
  };

  const openPopupCta = () => {
    if (!popup) return;
    markPopupShown(popup.id);
    const href = popup.href;
    setPopup(null);
    if (href) go(href);
  };

  /**
   * "Hemen Oyna" akışı:
   * - Oturum yoksa → /front/login
   * - Oturum varsa → oyunun kendi sayfası
   */
  const startGame = (href: string) => {
    if (sessionLoading) {
      notify("Oturum kontrol ediliyor…");
      return;
    }
    if (!memberAuthed) {
      notify("Oyuna başlamak için giriş yapmalısınız.");
      go("/front/login");
      return;
    }
    go(href);
  };

  const slides = useMemo(
    () => content.slides.filter((s) => s.enabled).sort((a, b) => a.order - b.order),
    [content.slides]
  );

  useEffect(() => {
    setSlide(0);
  }, [slides.length]);

  useEffect(() => {
    if (slides.length === 0) return;
    const t = setInterval(() => setSlide((s) => (s + 1) % slides.length), 5000);
    return () => clearInterval(t);
  }, [slides.length]);

  /** Kart/etiket tıklaması: varsa gerçek rotaya, yoksa bildirime gider. */
  const openLabel = (label: string) => {
    const route = routeForLabel(label);
    if (route) go(route);
    else notify(`${label} — hazırlanıyor…`);
  };

  return (
    <>
      {/* 1 · Hızlı ikon satırı */}
      <section className="grid grid-cols-3 gap-3 sm:grid-cols-6">
        {content.iconCards.map((c) => {
          const Icon = ICON_MAP[c.icon] ?? Rocket;
          return (
            <button
              key={c.id}
              type="button"
              onClick={() => openLabel(c.label)}
              className="group flex flex-col items-center gap-1.5"
            >
              <span className="flex size-14 items-center justify-center rounded-full border border-[#1c3a5e] bg-[#0f2748] transition-all group-hover:border-[#33e0f2] group-hover:shadow-[0_0_16px_#33e0f255]">
                <Icon className="size-6 text-[#33e0f2]" />
              </span>
              <span className="border-b-2 border-[#e8b84b] pb-0.5 text-center text-[12px] font-bold leading-tight">
                {c.label}
              </span>
            </button>
          );
        })}
      </section>

      {/* 2 · Ana slider — superadmin Site İçeriği'nden yönetilir */}
      {slides.length > 0 && (
        <section className="relative overflow-hidden rounded-xl border border-[#1c3a5e]">
          <div className="flex transition-transform duration-500" style={{ transform: `translateX(-${slide * 100}%)` }}>
            {slides.map((s) => (
              <Link
                key={s.id}
                href={s.href || "/front"}
                onClick={(e) => {
                  if (!s.href) return;
                  // Dış bağlantı yeni sekmede, rota dışı olanlar bildirim verir
                  if (/^https?:\/\//i.test(s.href)) {
                    window.open(s.href, "_blank", "noopener,noreferrer");
                    e.preventDefault();
                  } else if (!s.href.startsWith("/front")) {
                    e.preventDefault();
                    notify(`${s.alt} sayfası hazırlanıyor…`);
                  }
                }}
                className="relative block min-w-full"
              >
                {s.image ? (
                  <>
                    <img
                      src={s.image}
                      alt={s.alt}
                      className="aspect-[1500/716] w-full object-cover"
                      loading="lazy"
                    />
                    {s.title && (
                      <div className="absolute inset-y-0 left-0 flex max-w-[70%] flex-col justify-center bg-gradient-to-r from-[#061224]/95 via-[#061224]/70 to-transparent px-6 sm:px-10">
                        {s.kicker && (
                          <div className="mb-2 text-[12px] font-black tracking-[0.2em] text-[#33e0f2]">{s.kicker}</div>
                        )}
                        <h2 className="text-2xl font-black leading-tight sm:text-4xl">{s.title}</h2>
                        {s.sub && <p className="mt-2 text-sm text-[#9db4d4] sm:text-base">{s.sub}</p>}
                        {s.cta && (
                          <span className="mt-4 inline-flex h-9 w-fit items-center rounded-[5px] bg-[#33e0f2] px-5 text-sm font-bold text-[#061224]">
                            {s.cta}
                          </span>
                        )}
                      </div>
                    )}
                  </>
                ) : (
                  <div className="flex aspect-[1500/716] w-full items-center justify-between gap-6 bg-[linear-gradient(105deg,#123057,#0a1a30)] px-6 py-8 sm:px-10">
                    <div>
                      {s.kicker && (
                        <div className="mb-2 text-[12px] font-black tracking-[0.2em] text-[#33e0f2]">{s.kicker}</div>
                      )}
                      <h2 className="text-2xl font-black leading-tight sm:text-4xl">{s.title || s.alt}</h2>
                      {s.sub && <p className="mt-2 text-sm text-[#9db4d4] sm:text-base">{s.sub}</p>}
                      <span className="mt-4 inline-flex h-9 items-center rounded-[5px] bg-[#33e0f2] px-5 text-sm font-bold text-[#061224]">
                        {s.cta || "Hemen Katıl"}
                      </span>
                    </div>
                    <div className="hidden size-32 items-center justify-center rounded-full border-4 border-white/10 sm:flex">
                      <Crown className="size-16 text-[#e8b84b]" />
                    </div>
                  </div>
                )}
              </Link>
            ))}
          </div>
          <button
            type="button"
            aria-label="Önceki"
            onClick={() => setSlide((s) => (s - 1 + slides.length) % slides.length)}
            className="absolute left-2 top-1/2 -translate-y-1/2 rounded-full bg-black/40 p-2 transition-colors hover:bg-black/70"
          >
            <ChevronLeft className="size-5" />
          </button>
          <button
            type="button"
            aria-label="Sonraki"
            onClick={() => setSlide((s) => (s + 1) % slides.length)}
            className="absolute right-2 top-1/2 -translate-y-1/2 rounded-full bg-black/40 p-2 transition-colors hover:bg-black/70"
          >
            <ChevronRight className="size-5" />
          </button>
          <div className="absolute bottom-3 left-1/2 flex -translate-x-1/2 gap-1.5">
            {slides.map((s, i) => (
              <button
                key={s.id}
                type="button"
                aria-label={`${i + 1}. slayt`}
                onClick={() => setSlide(i)}
                className={`h-1.5 rounded-full transition-all ${
                  i === slide ? "w-6 bg-[#33e0f2]" : "w-1.5 bg-white/30"
                }`}
              />
            ))}
          </div>
        </section>
      )}

      {/* 3 · Aksiyon kartları */}
      <section className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {content.actionCards.map((a) => {
          const Icon = ICON_MAP[a.icon] ?? Crown;
          return (
            <button
              key={a.id}
              type="button"
              onClick={() => openLabel(a.title)}
              className="flex items-center gap-4 rounded-xl border border-[#1c3a5e] bg-[#0f2748] p-4 text-left transition-all hover:-translate-y-0.5 hover:border-[#33e0f2]"
            >
              <span className="flex size-12 shrink-0 items-center justify-center rounded-lg bg-[#33e0f2]/15">
                <Icon className="size-6 text-[#33e0f2]" />
              </span>
              <span>
                <span className="block text-lg font-black leading-tight sm:text-[25px]">{a.title}</span>
                <span className="block text-sm text-[#7e97bd]">{a.sub}</span>
              </span>
            </button>
          );
        })}
      </section>

      {/* 4 · Öne çıkan maçlar — Site İçeriği > Öne Çıkan Maçlar */}
      {content.featuredMatches.length > 0 && (
        <section>
          <div className="mb-3 flex items-end justify-between gap-3">
            <h2 className="text-xl font-black">
              Öne Çıkan <span className="text-[#e8b84b]">Maçlar</span>
            </h2>
            <button
              type="button"
              onClick={() => go("/front/sports")}
              className="inline-flex items-center gap-1 text-[13px] font-bold text-[#33e0f2] transition-colors hover:text-[#5feaf8]"
            >
              Tümü <ArrowRight className="size-3.5" />
            </button>
          </div>
          <div className="flex gap-3 overflow-x-auto pb-1">
            {content.featuredMatches.map((m) => (
              <div
                key={m.id}
                className="min-w-[260px] shrink-0 rounded-xl border border-[#1c3a5e] bg-[#0f2748] p-4"
              >
                <div className="flex items-center justify-between gap-2 text-[12px] text-[#7e97bd]">
                  <span className="truncate">{m.league}</span>
                  <span className="shrink-0">{m.time}</span>
                </div>
                <div className="mt-2 text-[15px] font-bold leading-snug">
                  {m.home} <span className="text-[#5f7ba3]">vs</span> {m.away}
                </div>
                <div className="mt-3 grid grid-cols-3 gap-1.5">
                  {([
                    ["1", m.o1],
                    ["X", m.ox],
                    ["2", m.o2],
                  ] as const).map(([pick, odd]) =>
                    odd.trim() ? (
                      <button
                        key={pick}
                        type="button"
                        onClick={() => {
                          addSlip({
                            id: `${Date.now()}-${m.id}-${pick}`,
                            match: `${m.home} - ${m.away}`,
                            pick,
                            odd,
                          });
                          notify(`Seçim eklendi: ${m.home} - ${m.away} (${pick}) @${odd}`);
                        }}
                        className="rounded-lg border border-[#1c3a5e] bg-[#0c2040] px-2 py-2 text-center transition-colors hover:border-[#33e0f2]"
                      >
                        <span className="block text-[11px] text-[#7e97bd]">
                          {pick === "X" ? "BER" : `MS ${pick}`}
                        </span>
                        <span className="block text-[14px] font-black text-[#e8b84b]">{odd}</span>
                      </button>
                    ) : null
                  )}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* 5 · Hızlı Menü */}
      <section>
        <h2 className="mb-3 text-xl font-black">
          Hızlı <span className="text-[#e8b84b]">Menü</span>
        </h2>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-6">
          {QUICK_TILES.map((t) => {
            const Icon = ICON_MAP[t.icon] ?? Gamepad2;
            return (
              <div
                key={t.title}
                className="group flex aspect-[4/3] flex-col justify-between rounded-xl p-4 transition-transform hover:-translate-y-1"
                style={{ background: `linear-gradient(160deg, ${t.from}, ${t.to})` }}
              >
                <Icon className="size-8 text-white/80" />
                <div>
                  <div className="text-[15px] font-bold leading-tight">{t.title}</div>
                  <button
                    type="button"
                    onClick={() => startGame(t.href)}
                    className="mt-2 inline-flex items-center gap-1 rounded-lg bg-[#33e0f2] px-3 py-1.5 text-[13px] font-bold text-[#061224] transition-colors hover:bg-[#5feaf8]"
                  >
                    Hemen Oyna <ArrowRight className="size-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* 5 · Canlı kazanç şeridi */}
      <section className="overflow-hidden rounded-xl border border-[#1c3a5e] bg-[#0c2040] py-3">
        <div className="pf-marquee pf-marquee-fast items-center gap-8 px-4">
          {[...BIG_WINS, ...BIG_WINS].map((w, i) => (
            <span key={i} className="flex shrink-0 items-center gap-2.5 pr-8">
              <span className="flex size-8 items-center justify-center rounded-md bg-gradient-to-br from-[#3b1d7a] to-[#1a1147] text-[11px]">
                🎰
              </span>
              <span className="text-[13px] font-medium text-[#9db4d4]">{w.user}</span>
              <span className="text-[14px] font-bold text-[#e8b84b]">{w.amount}</span>
              <span className="text-[12.5px] text-[#7e97bd]">{w.game}</span>
            </span>
          ))}
        </div>
      </section>

      {/* 6 · Çift banner */}
      <section className="grid gap-3 md:grid-cols-2">
        <BannerCard
          title="Mobil Uygulamalar"
          sub="Hemen İndir"
          icon={Smartphone}
          from="#123a5a"
          to="#0a1f3e"
          onAction={() => go("/front/app")}
        />
        <BannerCard
          title="Canlı Yayın"
          sub="Hemen İzle"
          icon={CirclePlay}
          from="#3a2f12"
          to="#1f180b"
          onAction={() => notify("Canlı yayın yakında…")}
        />
      </section>

      {/* 7 · Promosyonlar — superadmin içeriği */}
      <section className="relative overflow-hidden rounded-xl border border-[#1c3a5e]">
        {content.promo.image && (
          <img src={content.promo.image} alt="" className="absolute inset-0 size-full object-cover" loading="lazy" />
        )}
        <div className="absolute inset-0 bg-gradient-to-r from-[#061224]/95 via-[#061224]/75 to-transparent" />
        <div className="relative flex flex-wrap items-center justify-between gap-4 px-6 py-7">
          <div>
            <h2 className="text-2xl font-black">
              {content.promo.title.split(" ")[0]}{" "}
              <span className="text-[#e8b84b]">{content.promo.title.split(" ").slice(1).join(" ")}</span>
            </h2>
            <p className="mt-1 text-sm text-[#9db4d4]">{content.promo.sub}</p>
          </div>
          <button
            type="button"
            onClick={() => go("/front/promotions")}
            className="h-9 rounded-[5px] bg-[#33e0f2] px-5 text-sm font-bold text-[#061224] transition-colors hover:bg-[#5feaf8]"
          >
            {content.promo.cta}
          </button>
        </div>
      </section>

      {/* 8 · Sağlayıcı şeridi */}
      <section className="relative">
        <div className="flex gap-3 overflow-x-auto pb-1">
          {PROVIDERS.map((p) => (
            <div
              key={p}
              className="flex h-20 min-w-[180px] shrink-0 items-center justify-center rounded-xl border border-[#1c3a5e] bg-[#0f2748] px-6 text-sm font-bold tracking-wide text-[#9db4d4] transition-colors hover:border-[#e8b84b] hover:text-white"
            >
              {p}
            </div>
          ))}
        </div>
      </section>

      {/* 9 · Açılış pop-up'ı — Site İçeriği > Açılış Pop-up'ları */}
      {popup && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Açılış pop-up'ı"
        >
          <div className="relative w-full max-w-md overflow-hidden rounded-2xl border border-[#1c3a5e] bg-[#0f2748] shadow-2xl">
            {!popup.required && (
              <button
                type="button"
                aria-label="Pop-up'ı kapat"
                onClick={closePopup}
                className="absolute right-2 top-2 z-10 rounded-full bg-black/40 p-1.5 text-white transition-colors hover:bg-black/70"
              >
                <X className="size-4" />
              </button>
            )}
            {popup.image ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={popup.image} alt={popup.alt} className="aspect-[16/9] w-full object-cover" />
            ) : (
              <div className="flex aspect-[16/9] w-full items-center justify-center bg-[linear-gradient(135deg,#123057,#0a1a30)]">
                <Crown className="size-14 text-[#e8b84b]" />
              </div>
            )}
            <div className="p-5">
              <p className="text-[15px] font-bold leading-snug">{popup.alt}</p>
              <button
                type="button"
                onClick={openPopupCta}
                className="mt-4 h-10 w-full rounded-[5px] bg-[#33e0f2] text-sm font-black text-[#061224] transition-colors hover:bg-[#5feaf8]"
              >
                İncele
              </button>
              {!popup.required && (
                <button
                  type="button"
                  onClick={closePopup}
                  className="mt-2 h-9 w-full rounded-[5px] border border-[#1c3a5e] text-[13px] font-bold text-[#9db4d4] transition-colors hover:border-[#33e0f2] hover:text-white"
                >
                  Daha sonra
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* 10 · Giriş modalı — Site İçeriği > Anasayfa (girişli olmayan oyunculara) */}
      {loginOpen && !popup && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Giriş"
        >
          <div className="relative w-full max-w-sm rounded-2xl border border-[#1c3a5e] bg-[#0f2748] p-6 text-center shadow-2xl">
            <button
              type="button"
              aria-label="Giriş penceresini kapat"
              onClick={() => setLoginOpen(false)}
              className="absolute right-3 top-3 rounded-full p-1.5 text-[#7e97bd] transition-colors hover:bg-white/10 hover:text-white"
            >
              <X className="size-4" />
            </button>
            <span className="mx-auto flex size-14 items-center justify-center rounded-full bg-[#e8b84b]/15">
              <Crown className="size-7 text-[#e8b84b]" />
            </span>
            <h2 className="mt-4 text-xl font-black">Heraklesbet&apos;e Hoş Geldin!</h2>
            <p className="mt-2 text-[13.5px] leading-relaxed text-[#9db4d4]">
              Giriş yap veya üye ol — hoş geldin bonusun seni bekliyor.
            </p>
            <button
              type="button"
              onClick={() => {
                setLoginOpen(false);
                go("/front/login");
              }}
              className="mt-5 h-10 w-full rounded-[5px] bg-[#33e0f2] text-sm font-black text-[#061224] transition-colors hover:bg-[#5feaf8]"
            >
              Giriş Yap
            </button>
            <button
              type="button"
              onClick={() => {
                setLoginOpen(false);
                go("/front/login?mode=register");
              }}
              className="mt-2.5 h-10 w-full rounded-[5px] bg-[#e8b84b] text-sm font-black text-[#061224] transition-colors hover:bg-[#f2c966]"
            >
              Üye Ol
            </button>
          </div>
        </div>
      )}
    </>
  );
}

/* ── Alt bileşen ───────────────────────────────────────────────────── */

function BannerCard({
  title,
  sub,
  icon: Icon,
  from,
  to,
  onAction,
}: {
  title: string;
  sub: string;
  icon: typeof Smartphone;
  from: string;
  to: string;
  onAction?: () => void;
}) {
  return (
    <div
      className="flex items-center justify-between gap-4 rounded-xl border border-[#1c3a5e] px-6 py-7"
      style={{ background: `linear-gradient(120deg, ${from}, ${to})` }}
    >
      <div>
        <h3 className="text-xl font-black">{title}</h3>
        <p className="mt-1 text-sm text-[#9db4d4]">{sub}</p>
        <button
          type="button"
          onClick={onAction}
          className="mt-3 inline-flex h-8 items-center gap-1.5 rounded-lg bg-[#33e0f2] px-4 text-[13px] font-bold text-[#061224] transition-colors hover:bg-[#5feaf8]"
        >
          <Download className="size-3.5" /> Hemen
        </button>
      </div>
      <Icon className="size-16 text-white/25" />
    </div>
  );
}
