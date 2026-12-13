"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { titleForPath } from "@/lib/menu";
import { useTheme } from "@/components/theme-provider";
import { Modal } from "@/components/ui/modal";
import { useToast } from "@/components/ui/toast";
import { Menu, Search, Bell, Sun, Moon, Monitor, ChevronRight, ChevronDown, LogOut, LockKeyhole } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { initialsOf } from "@/hooks/use-session-info";

interface TopbarProps {
  onMenuClick: () => void;
  onlineCount?: number;
  operator?: {
    displayName: string;
    email: string | null;
    roleLabel: string;
    username: string;
  } | null;
}

const NOTIFICATIONS = [
  { id: "n1", text: "3 yeni KYC incelemesi bekliyor.", href: "/kyc" },
  { id: "n2", text: "@saho42 çekim talebi onayınızı bekliyor.", href: "/withdrawals" },
  { id: "n3", text: "USDT kasa bakiyesi eşik altında: 5.200 USDT.", href: "/wallets" },
  { id: "n4", text: "Destek talebi 12 saattir yanıtsız: @marie34.", href: "/support" },
];

export function Topbar({ onMenuClick, onlineCount = 0, operator = null }: TopbarProps) {
  const pathname = usePathname();
  const router = useRouter();
  const toast = useToast();
  const { theme, setTheme } = useTheme();
  const [scrolled, setScrolled] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [term, setTerm] = useState("");
  const [notifOpen, setNotifOpen] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 4);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  /** ⌘K / Ctrl+K ile arama penceresini aç. */
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setSearchOpen(true);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const submitSearch = (e: FormEvent) => {
    e.preventDefault();
    const q = term.trim();
    setSearchOpen(false);
    router.push(q ? `/users?q=${encodeURIComponent(q)}` : "/users");
  };

  const pageTitle = titleForPath(pathname);
  const sectionLabel =
    pathname === "/" ? "Genel Bakış" : sectionForPath(pathname);

  return (
    <header
      className={`sticky top-0 z-30 flex h-14 items-center gap-2 border-b border-line bg-surface/90 px-3 backdrop-blur transition-shadow sm:px-4 ${
        scrolled ? "shadow-xs" : ""
      }`}
    >
      <button
        onClick={onMenuClick}
        className="rounded-md p-2 text-fg-muted hover:bg-fill-2 lg:hidden"
        aria-label="Menüyü aç"
      >
        <Menu className="size-5" />
      </button>

      {/* Breadcrumb */}
      <nav aria-label="Konum" className="hidden min-w-0 items-center gap-1 text-sm sm:flex">
        <span className="text-fg-muted">{sectionLabel}</span>
        <ChevronRight className="size-3.5 text-fg-faint" />
        <span className="truncate font-medium text-fg">{pageTitle}</span>
      </nav>

      {/* Araç / kullanıcı arama */}
      <button
        onClick={() => setSearchOpen(true)}
        className="ml-1 flex h-9 min-w-0 flex-1 max-w-md items-center gap-2 rounded-lg border border-line bg-surface-2 px-3 text-left text-sm text-fg-subtle transition-colors hover:border-line-strong sm:ml-4"
        aria-label="Araç veya kullanıcı ara"
      >
        <Search className="size-4 shrink-0" />
        <span className="truncate">Araç veya @kullanıcı ara…</span>
        <kbd className="ml-auto hidden shrink-0 rounded border border-line bg-surface px-1.5 py-px text-[11px] font-medium text-fg-muted sm:block">
          ⌘K
        </kbd>
      </button>

      {/* Çevrimiçi */}
      <Link
        href="/online-members"
        className="hidden h-9 items-center gap-1.5 rounded-lg border border-line px-3 text-[13px] font-medium text-fg-secondary hover:bg-fill-1 md:flex"
      >
        <span className="relative flex size-2">
          <span className="absolute inline-flex size-full animate-ping rounded-full bg-success opacity-60" />
          <span className="relative inline-flex size-2 rounded-full bg-success" />
        </span>
        {onlineCount} çevrimiçi
      </Link>

      {/* Tema seçici */}
      <div
        role="radiogroup"
        aria-label="Tema"
        className="hidden items-center gap-0.5 rounded-lg border border-line p-0.5 lg:flex"
      >
        {(
          [
            ["light", Sun, "Açık"],
            ["dark", Moon, "Koyu"],
            ["system", Monitor, "Sistem"],
          ] as const
        ).map(([value, Icon, label]) => (
          <button
            key={value}
            role="radio"
            aria-checked={theme === value}
            aria-label={label}
            onClick={() => setTheme(value)}
            className={`rounded-md p-1.5 transition-colors ${
              theme === value ? "bg-fill-3 text-fg" : "text-fg-subtle hover:text-fg"
            }`}
          >
            <Icon className="size-3.5" />
          </button>
        ))}
      </div>

      {/* Bildirimler */}
      <button
        onClick={() => setNotifOpen(true)}
        className="relative rounded-md p-2 text-fg-muted hover:bg-fill-2"
        aria-label="Bildirimler"
      >
        <Bell className="size-5" />
        <span className="absolute right-1.5 top-1.5 size-2 rounded-full bg-danger ring-2 ring-surface" />
      </button>

      {/* Operatör menüsü */}
      <div className="relative">
        <button
          onClick={() => setMenuOpen((v) => !v)}
          aria-expanded={menuOpen}
          className="flex h-9 items-center gap-2 rounded-lg border border-line pl-1.5 pr-2.5 hover:bg-fill-1"
        >
          <span className="flex size-7 items-center justify-center rounded-full bg-primary-soft text-[11px] font-bold text-primary">
            {initialsOf(operator?.displayName || operator?.username || "?")}
          </span>
          <span className="hidden text-left leading-tight sm:block">
            <span className="block text-[13px] font-medium text-fg">
              {operator?.displayName || operator?.username || "Operatör"}
            </span>
            <span className="block text-[11px] text-fg-muted">{operator?.roleLabel ?? "Operatör"}</span>
          </span>
          <ChevronDown className="hidden size-3.5 text-fg-faint sm:block" />
        </button>

        {menuOpen && (
          <>
            <div className="fixed inset-0 z-40" onClick={() => setMenuOpen(false)} aria-hidden />
            <div className="absolute right-0 top-11 z-50 w-56 overflow-hidden rounded-xl border border-line bg-surface py-1.5 shadow-modal">
              <div className="border-b border-line px-3.5 pb-2.5 pt-1.5">
                <div className="truncate text-sm font-medium text-fg">
                  {operator?.displayName || operator?.username || "Operatör"}
                </div>
                <div className="truncate text-[12.5px] text-fg-muted">
                  {operator?.email ?? "—"} · {operator?.roleLabel ?? "Operatör"}
                </div>
              </div>
              <Link
                href="/security"
                onClick={() => setMenuOpen(false)}
                className="flex items-center gap-2.5 px-3.5 py-2 text-sm text-fg-secondary hover:bg-fill-1"
              >
                <LockKeyhole className="size-4 text-fg-muted" />
                Güvenlik (2FA)
              </Link>
              <button
                onClick={logout}
                className="flex w-full items-center gap-2.5 px-3.5 py-2 text-left text-sm text-danger hover:bg-danger-soft"
              >
                <LogOut className="size-4" />
                Çıkış yap
              </button>
            </div>
          </>
        )}
      </div>

      {/* Arama penceresi (⌘K) */}
      <Modal
        open={searchOpen}
        onClose={() => setSearchOpen(false)}
        title="Ara"
        description="Üye adı, e-posta veya telefon ile arayın — sonuçlar Müşteriler sayfasında listelenir."
      >
        <form onSubmit={submitSearch} className="space-y-3">
          <input
            autoFocus
            value={term}
            onChange={(e) => setTerm(e.target.value)}
            placeholder="Araç veya @kullanıcı ara…"
            className="h-10 w-full rounded-lg border border-line bg-surface-2 px-3 text-sm text-fg outline-none transition-colors placeholder:text-fg-faint focus:border-primary focus:ring-2 focus:ring-primary-ring"
          />
          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => setSearchOpen(false)}
              className="h-10 rounded-lg border border-line px-4 text-sm font-medium text-fg-secondary transition-colors hover:bg-fill-1"
            >
              Vazgeç
            </button>
            <button
              type="submit"
              className="h-10 rounded-lg bg-primary px-5 text-sm font-semibold text-primary-fg transition-colors hover:bg-primary-hover"
            >
              Müşterilerde Ara
            </button>
          </div>
        </form>
      </Modal>

      {/* Bildirimler penceresi */}
      <Modal
        open={notifOpen}
        onClose={() => setNotifOpen(false)}
        title="Bildirimler"
        description="Son sistem ve operasyon uyarıları."
        footer={
          <>
            <button
              type="button"
              onClick={() => setNotifOpen(false)}
              className="h-10 rounded-lg border border-line px-4 text-sm font-medium text-fg-secondary transition-colors hover:bg-fill-1"
            >
              Kapat
            </button>
            <button
              type="button"
              onClick={() => {
                setNotifOpen(false);
                toast.success("Tüm bildirimler okundu olarak işaretlendi.");
              }}
              className="h-10 rounded-lg bg-primary px-5 text-sm font-semibold text-primary-fg transition-colors hover:bg-primary-hover"
            >
              Tümünü okundu işaretle
            </button>
          </>
        }
      >
        <ul className="divide-y divide-line overflow-hidden rounded-lg border border-line">
          {NOTIFICATIONS.map((n) => (
            <li key={n.id}>
              <button
                type="button"
                onClick={() => {
                  setNotifOpen(false);
                  router.push(n.href);
                }}
                className="flex w-full items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-fill-1"
              >
                <span className="size-2 shrink-0 rounded-full bg-danger" />
                <span className="flex-1 text-[13.5px] text-fg-secondary">{n.text}</span>
              </button>
            </li>
          ))}
        </ul>
      </Modal>
    </header>
  );
}

async function logout() {
  try {
    await fetch("/api/auth/logout", { method: "POST" });
  } finally {
    window.location.href = "/login";
  }
}

function sectionForPath(pathname: string): string {
  const map: Record<string, string> = {
    "/crm": "Genel Bakış",
    "/deposits": "Finans",
    "/withdrawals": "Finans",
    "/payment-methods": "Finans",
    "/users": "Üyeler",
    "/online-members": "Üyeler",
    "/live-players": "Üyeler",
    "/kyc": "Üyeler",
    "/verification-codes": "Üyeler",
    "/risk-fraud": "Üyeler",
    "/multi-account": "Üyeler",
    "/deneme-bonusu-panel": "Oyun & Bahis",
    "/sports-bets": "Oyun & Bahis",
    "/casino-games": "Oyun & Bahis",
    "/game-providers": "Oyun & Bahis",
    "/bonuses": "Pazarlama",
    "/bonus-codes": "Pazarlama",
    "/kazi-kazan": "Pazarlama",
    "/vip-levels": "Pazarlama",
    "/referral-claims": "Pazarlama",
    "/activity-logs": "Sistem",
    "/security": "Sistem",
  };
  const base = "/" + pathname.split("/").filter(Boolean)[0];
  return map[base] ?? "Genel Bakış";
}
