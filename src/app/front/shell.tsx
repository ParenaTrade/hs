"use client";

// Heraklesbet ön yüz kabuğu: duyuru bandı, üst bar, ana menü, footer,
// anlık bildirim, canlı destek widget'ı ve alt sabit bar.
// Tüm /front sayfaları bu kabuğu kullanır; içerik children ile gelir.

import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  ArrowRight,
  Bell,
  ChevronDown,
  Cherry,
  Crown,
  Flag,
  Gamepad2,
  Gift,
  Headphones,
  KeyRound,
  LogIn,
  LogOut,
  Search,
  Spade,
  Ticket,
  Timer,
  Trophy,
  Tv,
  User,
  UserPlus,
  Wrench,
  X,
  Zap,
  Rocket,
  Star,
} from "lucide-react";
import { useMemberSession } from "@/hooks/use-member-session";
import { ICON_MAP, useFrontContent, useFrontHome } from "@/lib/front-content";
import { routeForLabel } from "@/lib/front-routes";
import { FRONT_SECTIONS } from "@/lib/front-sections";
import { INFO_PAGE_SLUGS } from "@/lib/info-pages";
import { Wordmark } from "@/components/wordmark";

/* ── Menü verisi (rota bağlantılı) ─────────────────────────────────── */

/** Betkom tarzı ana başlık menüsü */
const NAV = [
  { label: "Spor Bahisleri", icon: Trophy, href: "/front/sports" },
  { label: "Canlı Bahisler", icon: Timer, href: "/front/live" },
  { label: "Özel Oran", icon: Zap, href: "/front/prelive" },
  { label: "Kiron", icon: Gamepad2, href: "/front/virtual" },
  { label: "Canlı Casino", icon: Spade, href: "/front/live-casino" },
  { label: "Slot Casino", icon: Cherry, href: "/front/slot" },
  { label: "Tapking", icon: Crown, href: "/front/tapking" },
];

/** “Daha Fazla” açılır menüsü */
const MORE_MENU = [
  { label: "Herakles Manager", icon: "star" as const, href: "/front/manager" },
  { label: "Sanal Süper Lig", icon: "rocket" as const, href: "/front/prelive" },
  { label: "Diğer Oyunlar", icon: "trophy" as const, href: "/front/other" },
  { label: "Promosyonlar", icon: "gift" as const, href: "/front/promotions" },
  { label: "Sponsorluklarımız", icon: "crown" as const, href: "/front/sponsor" },
  { label: "Turnuvalar", icon: "ticket" as const, href: "/front/tournaments" },
];

/** “Devam” ile açılan ek menü öğeleri */
const EXTRA_NAV = [
  { label: "Sanal", icon: Rocket, href: "/front/virtual" },
  { label: "E-Spor", icon: Gamepad2, href: "/front/espor" },
  { label: "Turnuvalar", icon: Trophy, href: "/front/tournaments" },
  { label: "Tombala", icon: Zap, href: "/front/tombala" },
];

// Başlık altındaki hızlı ikon satırı artık Site İçeriği'ndeki iconCards
// dizisinden gelir (admin düzenleyebilir); rota eşlemesi routeForLabel ile.

/* ── Ortam (bildirim + yönlendirme + kupon) ────────────────────────── */

export interface SlipItem {
  id: string;
  match: string;
  pick: string;
  odd: string;
}

interface FrontUi {
  /** Anlık bildirim balonu */
  notify: (msg: string) => void;
  /** İç rotaya gider, http adresini yeni sekmede açar */
  go: (route: string) => void;
  /** Kupon seçimleri */
  slip: SlipItem[];
  addSlip: (item: SlipItem) => void;
  clearSlip: () => void;
  /** Üye oturumunu tazeler (bakiye/üst bar güncellemesi için) */
  refreshSession: () => void;
}

const FrontUiCtx = createContext<FrontUi | null>(null);

export function useFront(): FrontUi {
  const ctx = useContext(FrontUiCtx);
  if (!ctx) throw new Error("useFront yalnızca FrontShell içinde kullanılabilir.");
  return ctx;
}

/* ── Kabuk ─────────────────────────────────────────────────────────── */

export function FrontShell({ children }: { children: ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const [content] = useFrontContent();
  const home = useFrontHome();
  const [tickerOpen, setTickerOpen] = useState(true);
  const [notice, setNotice] = useState<string | null>(null);
  const [moreOpen, setMoreOpen] = useState(false);
  const [navExpanded, setNavExpanded] = useState(false);
  const [chatOpen, setChatOpen] = useState(false);
  const [chatStarted, setChatStarted] = useState(false);
  const [chatMsgs, setChatMsgs] = useState<{ from: "bot" | "me"; text: string }[]>([]);
  const [chatInput, setChatInput] = useState("");
  const [slip, setSlip] = useState<SlipItem[]>([]);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");

  // 18+ yaş kapısı — ilk ziyarette gösterilir, onay localStorage'da saklanır.
  const [ageGate, setAgeGate] = useState<"check" | "show" | "ok">("check");
  const [ageDenied, setAgeDenied] = useState(false);

  useEffect(() => {
    try {
      setAgeGate(window.localStorage.getItem("hb_age_ok") === "1" ? "ok" : "show");
    } catch {
      setAgeGate("show");
    }
  }, []);

  // Arama katmanı — Escape ile kapanır.
  useEffect(() => {
    if (!searchOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setSearchOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [searchOpen]);

  const notify = (msg: string) => {
    setNotice(msg);
    window.setTimeout(() => setNotice((n) => (n === msg ? null : n)), 2200);
  };

  const go = (route: string) => {
    if (/^https?:\/\//i.test(route)) {
      window.open(route, "_blank", "noopener,noreferrer");
      return;
    }
    if (route === pathname) return;
    router.push(route);
  };

  const goLogin = (mode?: string) =>
    router.push(mode ? `/front/login?mode=${mode}` : "/front/login");

  // Üye oturumu — üst bar ve alt bar girişli durumu gösterir.
  const session = useMemberSession();
  const member = session.member;
  const authed = session.authed;

  const logoutMember = async () => {
    try {
      await fetch("/api/member/logout", { method: "POST" });
    } catch {
      /* çevrimdışı — yine de yerel olarak çıkılır */
    }
    session.refresh();
    notify("Çıkış yapıldı.");
    router.push("/front");
  };

  const addSlip = (item: SlipItem) => setSlip((s) => [...s, item]);
  const clearSlip = () => setSlip([]);

  const isActive = (href: string) => pathname === href;

  // Alt sayfalardaki "Canlı Destek" düğmeleri kabuktaki sohbet penceresini açar.
  useEffect(() => {
    const open = () => setChatOpen(true);
    window.addEventListener("hb:open-support", open);
    return () => window.removeEventListener("hb:open-support", open);
  }, []);

  // Arama — ön yüz bölümleri + Hakkımızda sayfaları üzerinde gerçek filtre.
  const q = searchQuery.trim().toLocaleLowerCase("tr");
  const searchResults =
    q.length < 2
      ? []
      : [
          ...FRONT_SECTIONS.filter(
            (s) =>
              s.title.toLocaleLowerCase("tr").includes(q) ||
              (s.lead ?? "").toLocaleLowerCase("tr").includes(q)
          ).map((s) => ({ label: s.title, sub: s.lead || "Bölüm", href: `/front/${s.slug}` })),
          ...INFO_PAGE_SLUGS.filter((p) => p.title.toLocaleLowerCase("tr").includes(q)).map((p) => ({
            label: p.title,
            sub: "Hakkımızda sayfası",
            href: `/front/info/${p.slug}`,
          })),
        ].slice(0, 8);

  // 18+ yaş doğrulaması — onaylanana kadar /front içeriği açılmaz.
  if (ageGate === "show" || ageDenied) {
    return (
      <div
        className="fixed inset-0 z-[100] flex items-center justify-center bg-[#061224]/97 px-5"
        style={{ fontFamily: "var(--font-pf)" }}
        role="dialog"
        aria-modal="true"
        aria-label="Yaş doğrulaması"
      >
        <div className="w-full max-w-md rounded-2xl border border-[#1c3a5e] bg-[#0a1a30] p-7 text-center shadow-2xl">
          <span className="mx-auto flex size-16 items-center justify-center rounded-full border-2 border-[#e8b84b] text-2xl font-black text-[#e8b84b]">
            18+
          </span>
          <h1 className="mt-5 text-xl font-black sm:text-2xl">Yaş Doğrulaması</h1>
          {ageDenied ? (
            <>
              <p className="mt-3 text-sm leading-relaxed text-[#f04a55]">
                Erişim kısıtlandırıldı. 18 yaşından küçüklerin platformu kullanması
                yasaktır.
              </p>
              <button
                type="button"
                onClick={() => setAgeDenied(false)}
                className="mt-6 inline-flex h-11 w-full items-center justify-center rounded-lg border border-[#1c3a5e] text-sm font-bold text-[#9db4d4] transition-colors hover:border-[#33e0f2] hover:text-white"
              >
                Geri dön
              </button>
            </>
          ) : (
            <>
              <p className="mt-3 text-sm leading-relaxed text-[#9db4d4]">
                Heraklesbet&apos;e erişmek ve oyunlara katılmak için 18 yaşından büyük
                olmanız gerekir. Sorumlu oyun çerçevesinde 18 yaş altı katılım yasaktır.
              </p>
              <button
                type="button"
                onClick={() => {
                  try {
                    window.localStorage.setItem("hb_age_ok", "1");
                  } catch {
                    /* depo yoksa yoksay */
                  }
                  setAgeGate("ok");
                }}
                className="mt-6 inline-flex h-11 w-full items-center justify-center rounded-lg bg-[#33e0f2] text-sm font-black text-[#061224] transition-colors hover:bg-[#5feaf8]"
              >
                Giriş — 18 yaşından büyüğüm
              </button>
              <button
                type="button"
                onClick={() => setAgeDenied(true)}
                className="mt-3 inline-flex h-10 w-full items-center justify-center rounded-lg text-[13px] font-semibold text-[#7e97bd] transition-colors hover:text-white"
              >
                18 yaşından küçüğüm
              </button>
              <p className="mt-4 text-[11.5px] leading-relaxed text-[#5f7ba3]">
                Lisans: Curaçao eGaming 8048/JAZ2026-001 · Kumar bağımlılık yapabilir.
              </p>
            </>
          )}
        </div>
      </div>
    );
  }

  // Bakım modu (Site İçeriği > Anasayfa) — tüm /front sayfaları bakım ekranına döner.
  if (home.maintenance) {
    return (
      <div
        className="flex min-h-screen flex-col items-center justify-center bg-[#0a1a30] px-6 text-center"
        style={{ fontFamily: "var(--font-pf)" }}
      >
        <div className="flex size-16 items-center justify-center rounded-full border border-[#1c3a5e] bg-[#0f2748]">
          <Wrench className="size-7 text-[#e8b84b]" />
        </div>
        <h1 className="mt-5 text-2xl font-black sm:text-3xl">Sitemiz Bakımda</h1>
        <p className="mt-2 max-w-md text-sm leading-relaxed text-[#9db4d4]">
          Heraklesbet kısa süreli bakım altında. En kısa sürede yeniden hizmetinizdeyiz —
          lütfen daha sonra tekrar deneyin.
        </p>
        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="inline-flex h-10 items-center rounded-[5px] bg-[#33e0f2] px-6 text-sm font-black text-[#061224] transition-colors hover:bg-[#5feaf8]"
          >
            Yenile
          </button>
          <Link
            href="/login"
            className="inline-flex h-10 items-center rounded-[5px] border border-[#1c3a5e] px-6 text-sm font-bold text-[#9db4d4] transition-colors hover:border-[#33e0f2] hover:text-white"
          >
            Yönetici Girişi
          </Link>
        </div>
      </div>
    );
  }

  return (
    <FrontUiCtx.Provider value={{ notify, go, slip, addSlip, clearSlip, refreshSession: session.refresh }}>
      <div className="min-h-screen bg-[#0a1a30] pb-16 text-white" style={{ fontFamily: "var(--font-pf)" }}>
        {/* 1 · Duyuru bandı */}
        {tickerOpen && content.ticker && (
          <div className="relative overflow-hidden bg-[#061224] py-1.5 text-[13px] font-medium tracking-wide text-[#9db4d4]">
            <div className="pf-marquee whitespace-nowrap">
              <span className="px-4">{content.ticker}</span>
              <span className="px-4">{content.ticker}</span>
              <span className="px-4">{content.ticker}</span>
              <span className="px-4">{content.ticker}</span>
            </div>
            <button
              type="button"
              aria-label="Duyuruyu kapat"
              onClick={() => setTickerOpen(false)}
              className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-[#7e97bd] transition-colors hover:bg-white/10 hover:text-white"
            >
              <X className="size-3.5" />
            </button>
          </div>
        )}

        {/* 2 · Üst bar */}
        <div className="border-b border-[#1c3a5e] bg-[#0c2040]">
          <div className="mx-auto flex h-9 max-w-[1240px] items-center gap-2 px-3 text-[12.5px] text-[#9db4d4] sm:gap-4">
            <button
              type="button"
              onClick={() => notify("Dil seçimi: Türkçe (TR)")}
              className="flex shrink-0 items-center gap-1.5 hover:text-white"
            >
              <Flag className="size-3.5" /> 🇹🇷 TR <ChevronDown className="size-3" />
            </button>
            <nav className="hidden items-center gap-4 lg:flex">
              {content.topLinks.map((l) => {
                const route = l.route || routeForLabel(l.label);
                return route ? (
                  <Link key={l.id} href={route} className="transition-colors hover:text-white">
                    {l.label}
                  </Link>
                ) : (
                  <button
                    key={l.id}
                    type="button"
                    onClick={() => notify(`${l.label} sayfası hazırlanıyor…`)}
                    className="transition-colors hover:text-white"
                  >
                    {l.label}
                  </button>
                );
              })}
            </nav>
            <div className="ml-auto flex items-center gap-2">
              <button
                type="button"
                aria-label="TV"
                onClick={() => notify("Canlı yayın yakında açılıyor…")}
                className="hidden rounded p-1.5 hover:bg-white/10 hover:text-white sm:block"
              >
                <Tv className="size-4" />
              </button>
              <Link
                href="/front/promotions"
                aria-label="Promosyonlar"
                className="hidden rounded p-1.5 hover:bg-white/10 hover:text-white sm:block"
              >
                <Gift className="size-4" />
              </Link>
              <button
                type="button"
                aria-label="Ara"
                onClick={() => setSearchOpen(true)}
                className="shrink-0 rounded p-1.5 hover:bg-white/10 hover:text-white"
              >
                <Search className="size-4" />
              </button>
              {!session.loading && !authed && (
                <>
                  <button
                    type="button"
                    onClick={() => goLogin()}
                    className="ml-1 h-7 shrink-0 rounded-[5px] border border-[#2c5486] bg-[#16345c] px-3.5 font-medium text-white transition-colors hover:bg-[#1d4273]"
                  >
                    Giriş Yap
                  </button>
                  <button
                    type="button"
                    onClick={() => goLogin("register")}
                    className="h-7 shrink-0 rounded-[5px] bg-[#e8b84b] px-3.5 font-bold text-[#061224] transition-colors hover:bg-[#f2c966]"
                  >
                    Kayıt Ol
                  </button>
                </>
              )}

              {authed && member && (
                <>
                  <button
                    type="button"
                    onClick={() => go("/front/panel")}
                    className="ml-1 hidden h-7 shrink-0 items-center gap-1.5 rounded-[5px] border border-[#33e0f2]/40 bg-[#33e0f2]/10 px-3 text-[12.5px] font-bold text-[#33e0f2] transition-colors hover:bg-[#33e0f2]/20 md:flex"
                  >
                    <User className="size-3.5" />
                    <span className="max-w-[120px] truncate">{member.username}</span>
                  </button>
                  <span className="block shrink-0 whitespace-nowrap rounded-[5px] bg-[#e8b84b]/15 px-2.5 py-1 text-[12.5px] font-black text-[#e8b84b]">
                    ₺{member.balance.toLocaleString("tr-TR", { minimumFractionDigits: 2 })}
                  </span>
                  <button
                    type="button"
                    onClick={() => void logoutMember()}
                    className="flex h-7 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-[5px] border border-[#2c5486] bg-[#16345c] px-3 text-[12.5px] font-medium text-white transition-colors hover:border-[#f87171] hover:text-[#f87171]"
                  >
                    <LogOut className="size-3.5" /> Çıkış
                  </button>
                </>
              )}
            </div>
          </div>
        </div>

        {/* 3 · Ana header */}
        <header className="relative border-b border-[#1c3a5e] bg-[#0d2142]">
          <div className="mx-auto flex h-16 max-w-[1240px] items-center gap-4 px-3">
            {/* Logo (video) — marka metni kaldırıldı, yalnızca görsel logo */}
            <Link href="/front" className="group flex shrink-0 items-center">
              <Wordmark className="text-[26px]" />
            </Link>

            <nav className="flex min-w-0 flex-1 items-center gap-1 overflow-x-auto">
              {NAV.map((n) => (
                <Link
                  key={n.label}
                  href={n.href}
                  data-active={isActive(n.href)}
                  className={`hb-nav flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1.5 text-[13.5px] font-medium transition-colors ${
                    isActive(n.href)
                      ? "bg-white/10 text-white"
                      : "text-[#9db4d4] hover:bg-white/10 hover:text-white"
                  }`}
                >
                  <span className="hb-nav-ico flex size-6 items-center justify-center rounded-full bg-[#1c3a5e] text-[#9db4d4]">
                    <n.icon className="size-3.5" />
                  </span>
                  <span className="hidden lg:inline">{n.label}</span>
                </Link>
              ))}
              {/* Daha Fazla açılır menüsü */}
              <div className="relative shrink-0">
                <button
                  type="button"
                  aria-expanded={moreOpen}
                  onClick={() => setMoreOpen((o) => !o)}
                  className={`hb-nav flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1.5 text-[13.5px] font-medium transition-colors ${
                    moreOpen ? "bg-white/10 text-white" : "text-[#9db4d4] hover:bg-white/10 hover:text-white"
                  }`}
                >
                  <span className="hb-nav-ico flex size-6 items-center justify-center rounded-full bg-[#1c3a5e]">
                    <ChevronDown className="size-3.5" />
                  </span>
                  <span className="hidden lg:inline">Daha Fazla</span>
                  <ChevronDown className={`size-3 transition-transform ${moreOpen ? "rotate-180" : ""}`} />
                </button>
                {moreOpen && (
                  <>
                    <button
                      type="button"
                      aria-label="Menüyü kapat"
                      tabIndex={-1}
                      onClick={() => setMoreOpen(false)}
                      className="fixed inset-0 z-30 cursor-default"
                    />
                    <div className="absolute left-0 top-full z-40 mt-2 w-60 rounded-xl border border-[#1c3a5e] bg-[#0d2142] p-2 shadow-[0_16px_40px_rgba(0,0,0,.5)]">
                      {MORE_MENU.map((m) => {
                        const Icon = ICON_MAP[m.icon] ?? Star;
                        return (
                          <Link
                            key={m.label}
                            href={m.href}
                            onClick={() => setMoreOpen(false)}
                            className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-[13.5px] text-[#9db4d4] transition-colors hover:bg-white/10 hover:text-white"
                          >
                            <span className="flex size-7 items-center justify-center rounded-full bg-[#1c3a5e] text-[#33e0f2]">
                              <Icon className="size-4" />
                            </span>
                            {m.label}
                          </Link>
                        );
                      })}
                    </div>
                  </>
                )}
              </div>
              {navExpanded &&
                EXTRA_NAV.map((n) => (
                  <Link
                    key={n.label}
                    href={n.href}
                    className={`hb-nav flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1.5 text-[13.5px] font-medium transition-colors ${
                      isActive(n.href)
                        ? "bg-white/10 text-white"
                        : "text-[#9db4d4] hover:bg-white/10 hover:text-white"
                    }`}
                  >
                    <span className="hb-nav-ico flex size-6 items-center justify-center rounded-full bg-[#1c3a5e]">
                      <n.icon className="size-3.5" />
                    </span>
                    <span className="hidden lg:inline">{n.label}</span>
                  </Link>
                ))}
              <button
                type="button"
                onClick={() => setNavExpanded((v) => !v)}
                className="shrink-0 rounded-full border border-[#1c3a5e] px-3 py-1.5 text-[13px] font-medium text-[#33e0f2] transition-colors hover:border-[#33e0f2] hover:bg-[#33e0f2]/10"
              >
                {navExpanded ? "Azalt" : "Devam"}
              </button>
            </nav>

            {/* Zıplayan hediye kutusu rozeti */}
            <Link
              href="/front/promotions"
              aria-label="Promosyonlar — hediye"
              className="hb-gift group relative flex size-11 shrink-0 items-center justify-center rounded-xl border border-[#e8b84b]/50 bg-gradient-to-b from-[#e8b84b]/25 to-[#e8b84b]/5 shadow-[0_0_18px_rgba(232,184,75,.35)] transition-shadow hover:shadow-[0_0_26px_rgba(232,184,75,.6)]"
            >
              <Gift className="size-6 text-[#e8b84b]" />
              <span className="absolute -right-1 -top-1 flex size-4 items-center justify-center rounded-full bg-[#f87171] text-[10px] font-black text-white">
                %
              </span>
            </Link>

            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              className="hidden h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#1c3a5e] text-[#9db4d4] hover:text-white sm:flex"
              aria-label="Ara"
            >
              <Search className="size-4" />
            </button>
          </div>

          {/* Hızlı ikon satırı */}
          <div className="border-t border-[#1c3a5e]/70 bg-[#0a1a30]/60">
            <div className="mx-auto flex max-w-[1240px] items-center gap-1 overflow-x-auto px-3 py-1.5">
              {content.iconCards.map((c) => {
                const Icon = ICON_MAP[c.icon] ?? Rocket;
                const route = routeForLabel(c.label);
                const cls =
                  "flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1 text-[12.5px] font-medium text-[#9db4d4] transition-colors hover:bg-white/10 hover:text-white";
                const inner = (
                  <>
                    <Icon className="size-3.5 text-[#e8b84b]" />
                    {c.label}
                  </>
                );
                if (route && /^https?:\/\//i.test(route)) {
                  return (
                    <a key={c.id} href={route} target="_blank" rel="noopener noreferrer" className={cls}>
                      {inner}
                    </a>
                  );
                }
                if (route) {
                  return (
                    <Link key={c.id} href={route} className={cls}>
                      {inner}
                    </Link>
                  );
                }
                return (
                  <button key={c.id} type="button" onClick={() => notify(`${c.label} hazırlanıyor…`)} className={cls}>
                    {inner}
                  </button>
                );
              })}
            </div>
          </div>
        </header>

        {/* 4 · Sayfa içeriği */}
        <main className="mx-auto max-w-[1240px] space-y-6 px-3 py-5">{children}</main>

        {/* 5 · Footer */}
        <footer className="border-t border-[#1c3a5e] bg-[#08182f]">
          <div className="mx-auto grid max-w-[1240px] gap-8 px-3 py-10 md:grid-cols-[repeat(3,minmax(0,1fr))_320px]">
            {content.footerCols.map((col) => (
              <div key={col.id}>
                <h3 className="mb-3 text-[15px] font-bold text-[#e8b84b]">{col.title}</h3>
                <ul className="space-y-2 text-sm text-[#7e97bd]">
                  {col.links.map((l) => {
                    if (l === "Canlı Destek") {
                      return (
                        <li key={l}>
                          <button
                            type="button"
                            onClick={() => setChatOpen(true)}
                            className="transition-colors hover:text-[#33e0f2]"
                          >
                            {l}
                          </button>
                        </li>
                      );
                    }
                    const route = routeForLabel(l);
                    return (
                      <li key={l}>
                        {route ? (
                          <Link href={route} className="transition-colors hover:text-[#33e0f2]">
                            {l}
                          </Link>
                        ) : (
                          <button
                            type="button"
                            onClick={() => notify(`${l} sayfası hazırlanıyor…`)}
                            className="transition-colors hover:text-[#33e0f2]"
                          >
                            {l}
                          </button>
                        )}
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))}
            <div>
              <Wordmark className="text-lg" />
              <p className="mt-2 text-sm text-[#7e97bd]">{content.footerAbout}</p>
              <div className="mt-3 flex gap-2">
                {["f", "IG", "X", "▶"].map((s) => (
                  <button
                    key={s}
                    type="button"
                    aria-label="Sosyal medya"
                    onClick={() => notify("Sosyal medya sayfası hazırlanıyor…")}
                    className="flex size-8 items-center justify-center rounded-full bg-[#16345c] text-[11px] font-bold text-[#9db4d4] transition-colors hover:bg-[#33e0f2] hover:text-[#061224]"
                  >
                    {s}
                  </button>
                ))}
              </div>
              <div className="mt-4 flex gap-2">
                <Link
                  href="/front/info/bayilik-sistemi"
                  className="inline-flex items-center gap-1.5 rounded-[5px] border border-[#1c3a5e] px-3 py-2 text-[13px] font-medium text-[#9db4d4] transition-colors hover:border-[#33e0f2] hover:text-white"
                >
                  <Star className="size-3.5" /> Bayi &amp; Ortaklık
                </Link>
                <button
                  type="button"
                  onClick={() => setChatOpen(true)}
                  className="inline-flex items-center gap-1.5 rounded-[5px] bg-[#33e0f2] px-3 py-2 text-[13px] font-bold text-[#061224] transition-colors hover:bg-[#5feaf8]"
                >
                  <Headphones className="size-3.5" /> Canlı Destek
                </button>
              </div>
            </div>
          </div>
          <div className="border-t border-[#1c3a5e] px-3 py-4 text-center text-[12.5px] text-[#7e97bd]">
            {content.footerLicense}
          </div>
        </footer>

        {/* Anlık bildirim */}
        {notice && (
          <div
            role="status"
            className="fixed bottom-16 left-1/2 z-50 -translate-x-1/2 rounded-lg border border-[#33e0f2]/40 bg-[#0f2748] px-4 py-2.5 text-[13px] font-medium text-white shadow-[0_8px_24px_rgba(0,0,0,0.5)]"
          >
            {notice}
          </div>
        )}

        {/* Arama katmanı — gerçek bölüm/sayfa araması */}
        {searchOpen && (
          <div
            className="fixed inset-0 z-[60] flex items-start justify-center bg-[#061224]/85 px-3 pt-[12vh]"
            onClick={() => setSearchOpen(false)}
          >
            <div
              className="w-full max-w-lg overflow-hidden rounded-xl border border-[#1c3a5e] bg-[#0d2142] shadow-[0_24px_60px_rgba(0,0,0,.6)]"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center gap-2 border-b border-[#1c3a5e] px-4">
                <Search className="size-4 shrink-0 text-[#7e97bd]" />
                <input
                  autoFocus
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Bölüm veya sayfa ara…"
                  aria-label="Ara"
                  className="h-12 flex-1 bg-transparent text-sm text-white outline-none placeholder:text-[#5f7ba3]"
                />
                <button
                  type="button"
                  aria-label="Aramayı kapat"
                  onClick={() => setSearchOpen(false)}
                  className="rounded p-1 text-[#7e97bd] transition-colors hover:text-white"
                >
                  <X className="size-4" />
                </button>
              </div>
              <div className="max-h-72 overflow-y-auto p-2">
                {searchResults.length === 0 ? (
                  <p className="px-3 py-6 text-center text-[13px] text-[#7e97bd]">
                    {q.length < 2
                      ? "Aramak için en az 2 karakter yazın."
                      : `“${searchQuery}” için sonuç bulunamadı.`}
                  </p>
                ) : (
                  searchResults.map((r) => (
                    <button
                      key={`${r.href}|${r.label}`}
                      type="button"
                      onClick={() => {
                        setSearchOpen(false);
                        setSearchQuery("");
                        go(r.href);
                      }}
                      className="flex w-full items-center justify-between gap-3 rounded-lg px-3 py-2.5 text-left transition-colors hover:bg-white/10"
                    >
                      <span className="min-w-0">
                        <span className="block truncate text-sm font-medium text-white">{r.label}</span>
                        <span className="block truncate text-[12px] text-[#7e97bd]">{r.sub}</span>
                      </span>
                      <ArrowRight className="size-4 shrink-0 text-[#33e0f2]" />
                    </button>
                  ))
                )}
              </div>
            </div>
          </div>
        )}

        {/* 6 · Canlı destek widget'ı */}
        <button
          type="button"
          onClick={() => setChatOpen(true)}
          className="fixed bottom-16 right-3 z-50 flex items-center gap-2 rounded-full bg-[#33e0f2] px-4 py-2.5 text-[13px] font-bold text-[#061224] shadow-[0_8px_24px_rgba(51,224,242,.35)] transition-colors hover:bg-[#5feaf8]"
        >
          <Headphones className="size-4" /> Canlı Destek
        </button>

        {chatOpen && (
          <div className="fixed bottom-28 right-3 z-50 flex w-[min(340px,calc(100vw-24px))] flex-col overflow-hidden rounded-2xl border border-[#1c3a5e] bg-[#0d2142] shadow-[0_20px_60px_rgba(0,0,0,.5)]">
            <div className="flex items-center justify-between border-b border-[#1c3a5e] bg-[#0c2040] px-4 py-3">
              <span className="flex items-center gap-2 text-[13.5px] font-bold">
                <span className="size-2 rounded-full bg-[#4ade80]" /> Canlı Destek
              </span>
              <button
                type="button"
                aria-label="Sohbeti kapat"
                onClick={() => setChatOpen(false)}
                className="rounded p-1 text-[#7e97bd] transition-colors hover:text-white"
              >
                <X className="size-4" />
              </button>
            </div>
            <div className="flex min-h-[190px] max-h-64 flex-col gap-2 overflow-y-auto p-3">
              {!chatStarted ? (
                <div className="flex flex-1 flex-col items-center justify-center gap-3 py-4 text-center">
                  <Headphones className="size-8 text-[#33e0f2]" />
                  <p className="text-[13px] text-[#9db4d4]">7/24 canlı destek ekibimiz sizinle.</p>
                  <button
                    type="button"
                    onClick={() => {
                      setChatStarted(true);
                      setChatMsgs([
                        { from: "bot", text: "Merhaba! Heraklesbet canlı desteğine hoş geldiniz. Nasıl yardımcı olabilirim?" },
                      ]);
                    }}
                    className="rounded-lg bg-[#33e0f2] px-4 py-2 text-[13px] font-bold text-[#061224] transition-colors hover:bg-[#5feaf8]"
                  >
                    Görüşmeye Başla
                  </button>
                </div>
              ) : (
                chatMsgs.map((m, i) => (
                  <div
                    key={i}
                    className={`max-w-[85%] rounded-xl px-3 py-2 text-[13px] leading-snug ${
                      m.from === "bot"
                        ? "self-start bg-[#16345c] text-white"
                        : "self-end bg-[#33e0f2] text-[#061224]"
                    }`}
                  >
                    {m.text}
                  </div>
                ))
              )}
            </div>
            {chatStarted && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const text = chatInput.trim();
                  if (!text) return;
                  setChatMsgs((m) => [...m, { from: "me", text }]);
                  setChatInput("");
                  window.setTimeout(() => {
                    setChatMsgs((m) => [
                      ...m,
                      { from: "bot", text: "Talebiniz alındı — danışmanımız birazdan yanıtlıyor olacak." },
                    ]);
                  }, 900);
                }}
                className="flex gap-2 border-t border-[#1c3a5e] p-3"
              >
                <input
                  value={chatInput}
                  onChange={(e) => setChatInput(e.target.value)}
                  placeholder="Mesajınız…"
                  aria-label="Mesaj"
                  className="h-9 flex-1 rounded-lg border border-[#1c3a5e] bg-[#0a1a30] px-3 text-[13px] text-white outline-none transition-colors placeholder:text-[#5f7ba3] focus:border-[#33e0f2]"
                />
                <button
                  type="submit"
                  aria-label="Gönder"
                  className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-[#33e0f2] text-[#061224] transition-colors hover:bg-[#5feaf8]"
                >
                  <ArrowRight className="size-4" />
                </button>
              </form>
            )}
          </div>
        )}

        {/* 7 · Alt sabit bar */}
        <nav className="fixed inset-x-0 bottom-0 z-50 border-t border-[#1c3a5e] bg-[#0c2040]/95 backdrop-blur">
          <div className="mx-auto flex h-14 max-w-[1240px] items-center justify-around px-2 text-[11px] text-[#9db4d4]">
            {(authed
              ? [
                  { icon: User, label: "Panelim", onClick: () => go("/front/panel") },
                  { icon: Gamepad2, label: "Manager", mobileHidden: true, onClick: () => go("/front/manager") },
                  { icon: Gift, label: "Promosyonlar", mobileHidden: true, onClick: () => go("/front/promotions") },
                  {
                    icon: Bell,
                    label: "Bildirimler",
                    badge: 0,
                    onClick: () => go("/front/notifications"),
                  },
                  {
                    icon: Ticket,
                    label: "Bahis Slip",
                    badge: slip.length,
                    onClick: () => go("/front/sports"),
                  },
                  { icon: LogOut, label: "Çıkış", onClick: () => void logoutMember() },
                  { icon: Headphones, label: "Destek", dot: true, onClick: () => setChatOpen(true) },
                ]
              : [
                  { icon: LogIn, label: "Giriş Yap", onClick: () => goLogin() },
                  { icon: Gamepad2, label: "Manager", mobileHidden: true, onClick: () => go("/front/manager") },
                  {
                    icon: UserPlus,
                    label: "Kayıt Ol !",
                    accent: true,
                    onClick: () => goLogin("register"),
                  },
                  {
                    icon: KeyRound,
                    label: "Şifreni Sıfırla",
                    mobileHidden: true,
                    onClick: () => goLogin("reset"),
                  },
                  { icon: Gift, label: "Promosyonlar", mobileHidden: true, onClick: () => go("/front/promotions") },
                  {
                    icon: Bell,
                    label: "Bildirimler",
                    badge: 0,
                    onClick: () => go("/front/notifications"),
                  },
                  {
                    icon: Ticket,
                    label: "Bahis Slip",
                    badge: slip.length,
                    onClick: () => go("/front/sports"),
                  },
                  { icon: Headphones, label: "Destek", dot: true, onClick: () => setChatOpen(true) },
                ]
            ).map((it) => (
              <BottomBtn key={it.label} {...it} />
            ))}
          </div>
        </nav>
      </div>
    </FrontUiCtx.Provider>
  );
}

/* ── Alt bileşenler ────────────────────────────────────────────────── */

function BottomBtn({
  icon: Icon,
  label,
  accent,
  badge,
  dot,
  mobileHidden,
  onClick,
}: {
  icon: typeof LogIn;
  label: string;
  accent?: boolean;
  badge?: number;
  dot?: boolean;
  /** Mobilde gizle (üstü menüden erişilebilir) — alt bar taşmasın */
  mobileHidden?: boolean;
  onClick?: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`relative h-full flex-col items-center justify-center gap-0.5 px-1.5 transition-colors ${
        mobileHidden ? "hidden sm:flex" : "flex"
      } ${accent ? "text-[#e8b84b]" : "hover:text-white"}`}
    >
      <Icon className="size-4.5" />
      <span className="whitespace-nowrap">{label}</span>
      {badge !== undefined && (
        <span className="absolute right-1.5 top-1 flex size-4 items-center justify-center rounded-full bg-[#33e0f2] text-[10px] font-bold text-[#061224]">
          {badge}
        </span>
      )}
      {dot && <span className="absolute right-2 top-1.5 size-2 rounded-full bg-[#4ade80]" />}
    </button>
  );
}

