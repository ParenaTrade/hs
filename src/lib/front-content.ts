// Heraklesbet oyuncu ön yüzü içerik modeli — superadmin "Site İçeriği" yönetir,
// /front anasayfa localStorage üzerinden okur. (demo: Supabase'e bağlanana kadar)

import { useCallback, useEffect, useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  Bell,
  Cherry,
  CirclePlay,
  Coins,
  Crown,
  Download,
  Flag,
  Gamepad2,
  Gift,
  Headphones,
  Home,
  KeyRound,
  LogIn,
  Percent,
  Rocket,
  Search,
  Smartphone,
  Spade,
  Star,
  Timer,
  Ticket,
  Trophy,
  Tv,
  UserPlus,
  Zap,
  type LucideIcon,
} from "lucide-react";
import { defaultInfoPages, type FrontInfoPage } from "@/lib/info-pages";

export type { FrontInfoPage };

/* ── Tipler ─────────────────────────────────────────────────────────── */

export type FrontIconName =
  | "rocket"
  | "zap"
  | "gamepad"
  | "star"
  | "crown"
  | "alert"
  | "trophy"
  | "timer"
  | "gift"
  | "percent"
  | "cherry"
  | "spade"
  | "smartphone"
  | "tv"
  | "coins"
  | "flag"
  | "bell"
  | "ticket"
  | "headphones"
  | "home"
  | "user-plus"
  | "key"
  | "log-in"
  | "download"
  | "circle-play"
  | "search";

export const ICON_MAP: Record<FrontIconName, LucideIcon> = {
  rocket: Rocket,
  zap: Zap,
  gamepad: Gamepad2,
  star: Star,
  crown: Crown,
  alert: AlertTriangle,
  trophy: Trophy,
  timer: Timer,
  gift: Gift,
  percent: Percent,
  cherry: Cherry,
  spade: Spade,
  smartphone: Smartphone,
  tv: Tv,
  coins: Coins,
  flag: Flag,
  bell: Bell,
  ticket: Ticket,
  headphones: Headphones,
  home: Home,
  "user-plus": UserPlus,
  key: KeyRound,
  "log-in": LogIn,
  download: Download,
  "circle-play": CirclePlay,
  search: Search,
};

export const ICON_OPTIONS: { value: FrontIconName; label: string }[] = (
  Object.keys(ICON_MAP) as FrontIconName[]
).map((k) => ({
  value: k,
  label: k
    .split("-")
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(" "),
}));

export interface FrontSlide {
  id: string;
  /** Hazır galeri yolu (/heraklesbet/slide-1.jpg) veya yüklenmiş görsel (data URL) */
  image: string;
  href: string;
  alt: string;
  /** Görsel yoksa metin slaytı olarak gösterilir */
  kicker: string;
  title: string;
  sub: string;
  cta: string;
  enabled: boolean;
  order: number;
}

export interface FrontIconCard {
  id: string;
  label: string;
  icon: FrontIconName;
}

export interface FrontActionCard {
  id: string;
  title: string;
  sub: string;
  icon: FrontIconName;
}

export interface FrontPromo {
  title: string;
  sub: string;
  cta: string;
  image: string;
}

export interface FrontFooterCol {
  id: string;
  title: string;
  links: string[];
}

export interface FrontContent {
  /** Site logosu — veri URL'i veya /heraklesbet/... yolu; boşsa metin logo kullanılır. */
  logo: string;
  ticker: string;
  slides: FrontSlide[];
  iconCards: FrontIconCard[];
  actionCards: FrontActionCard[];
  promo: FrontPromo;
  footerAbout: string;
  footerLicense: string;
  footerCols: FrontFooterCol[];
  /** Hakkımızda alt sayfaları — admin panelinden düzenlenebilir. */
  infoPages: FrontInfoPage[];
  updatedAt: number | null;
}

/* ── Hazır görsel galerisi (public/heraklesbet) ─────────────────────── */

export const PRESET_IMAGES: { value: string; label: string }[] = [
  ...Array.from({ length: 9 }, (_, i) => ({
    value: `/heraklesbet/slide-${i + 1}.jpg`,
    label: `Slider Banner ${i + 1}`,
  })),
  ...Array.from({ length: 8 }, (_, i) => ({
    value: `/heraklesbet/promo-${i + 1}.webp`,
    label: `Banner Klasörü ${i + 1}`,
  })),
];

export const EMPTY_IMAGE = "";

/** Varsayılan site logosu — kullanıcının verdiği Heraklesbet neon logo animasyonu (mp4, kırpılmış). */
export const DEFAULT_LOGO = "/heraklesbet/logo.mp4";

/** Logo kaynak bir video mu? (mp4/webm) */
export function isVideoLogo(value: string): boolean {
  return /\.(mp4|webm|ogv)(\?|$)/i.test(value) || value.startsWith("data:video/");
}

/* ── Varsayılan içerik ──────────────────────────────────────────────── */

export function defaultFrontContent(): FrontContent {
  return {
    logo: DEFAULT_LOGO,
    ticker:
      "BUGÜNE ÖZEL YATIRIMINI YAP, SLOT OYUNLARINDA BAKİYENİ 7X KATLA, 15X ÇEKİM FIRSATINI KAÇIRMA!",
    // Varsayılan slider — heraklesbet/banner klasöründeki banner'lar
    slides: [
      { id: "fs1", image: "/heraklesbet/promo-1.webp", href: "/front/login?mode=register", alt: "Hoş Geldin Bonusu", kicker: "", title: "", sub: "", cta: "", enabled: true, order: 10 },
      { id: "fs2", image: "/heraklesbet/promo-2.webp", href: "/front/login?mode=register", alt: "Yatırım Bonusu", kicker: "", title: "", sub: "", cta: "", enabled: true, order: 20 },
      { id: "fs3", image: "/heraklesbet/promo-3.webp", href: "/front/login?mode=register", alt: "Kayıp Bonusu %20", kicker: "", title: "", sub: "", cta: "", enabled: true, order: 30 },
      { id: "fs4", image: "/heraklesbet/promo-4.webp", href: "/front/login?mode=register", alt: "Heraklesbet Bonus", kicker: "", title: "", sub: "", cta: "", enabled: true, order: 40 },
      { id: "fs5", image: "/heraklesbet/promo-5.webp", href: "/front/login?mode=register", alt: "Özel Bonus", kicker: "", title: "", sub: "", cta: "", enabled: true, order: 50 },
      { id: "fs6", image: "/heraklesbet/promo-6.webp", href: "/front/login?mode=register", alt: "Heraklesbet Promosyon", kicker: "", title: "", sub: "", cta: "", enabled: true, order: 60 },
      { id: "fs7", image: "/heraklesbet/promo-7.webp", href: "/front/login?mode=register", alt: "Haftalık Kayıp Bonusu", kicker: "", title: "", sub: "", cta: "", enabled: true, order: 70 },
      { id: "fs8", image: "/heraklesbet/promo-8.webp", href: "/front/login?mode=register", alt: "Heraklesbet Kayıp Bonusu", kicker: "", title: "", sub: "", cta: "", enabled: true, order: 80 },
    ],
    iconCards: [
      { id: "ic1", label: "Sanal Süper Lig", icon: "rocket" },
      { id: "ic2", label: "Özel Oran", icon: "zap" },
      { id: "ic3", label: "Herakles.İO", icon: "gamepad" },
      { id: "ic4", label: "Herakles Manager", icon: "star" },
      { id: "ic5", label: "Sponsorluk", icon: "crown" },
      { id: "ic6", label: "Dikkat!", icon: "alert" },
    ],
    actionCards: [
      { id: "ac1", title: "Üyelik Oluştur", sub: "Hemen Kazan!", icon: "user-plus" },
      { id: "ac2", title: "Arkadaşını Getir", sub: "Hemen Kazan!", icon: "user-plus" },
      { id: "ac3", title: "V.I.P", sub: "Hemen Kazan!", icon: "crown" },
      { id: "ac4", title: "Promosyonlar", sub: "Hemen Kazan!", icon: "percent" },
    ],
    promo: {
      title: "Promosyonlar",
      sub: "Hoş geldin bonusundan kayıp iadesine tüm fırsatlar burada.",
      cta: "Hemen İncele",
      image: "/heraklesbet/promo-3.webp",
    },
    footerAbout: "Heraklesbet — spor bahisleri, canlı bahis, slot ve canlı casino deneyimi.",
    footerLicense:
      "Heraklesbet, Curaçao eGaming lisansı ile faaliyet gösterir. Lisans No: 8048/JAZ2026-001. 18 yaşından küçükler oynayamaz. © Heraklesbet, 2026",
    footerCols: [
      {
        id: "fc1",
        title: "Heraklesbet Hakkında",
        links: ["Hakkımızda", "Lisans ve Güvenlik", "Sorumlu Oyun", "Kullanım Şartları", "Gizlilik Politikası"],
      },
      {
        id: "fc2",
        title: "Ürünlerimiz",
        links: ["Spor Bahisleri", "Canlı Bahis", "Slot Casino", "Canlı Casino", "Sanal Bahis", "Promosyonlar"],
      },
      {
        id: "fc3",
        title: "İletişim & Ortaklık",
        links: ["İletişim Kanallarımız", "Bayilik Sistemi", "Affiliate", "Canlı Destek", "SSS"],
      },
    ],
    updatedAt: null,
    infoPages: defaultInfoPages(),
  };
}

/* ── Kalıcı depolama (demo: localStorage — Supabase sonrası tablo) ──── */

export const FRONT_CONTENT_KEY = "hb_front_content_v2";

export function loadFrontContent(): FrontContent {
  if (typeof window === "undefined") return defaultFrontContent();
  try {
    const raw = window.localStorage.getItem(FRONT_CONTENT_KEY);
    if (!raw) return defaultFrontContent();
    const parsed = JSON.parse(raw) as Partial<FrontContent>;
    const merged: FrontContent = { ...defaultFrontContent(), ...parsed };
    // Eski kayıtlarda eksik/yeni alt sayfalar varsa varsayılanlarla tamamla.
    const defaults = defaultInfoPages();
    const saved = Array.isArray(parsed.infoPages) ? parsed.infoPages : [];
    merged.infoPages = defaults.map(
      (d) => saved.find((p) => p && p.slug === d.slug) ?? d,
    );
    return merged;
  } catch {
    return defaultFrontContent();
  }
}

export function saveFrontContent(content: FrontContent): boolean {
  if (typeof window === "undefined") return false;
  try {
    window.localStorage.setItem(FRONT_CONTENT_KEY, JSON.stringify(content));
    return true;
  } catch {
    return false; // kota dolu olabilir
  }
}

/** Anasayfa: açılışta yükler, diğer sekmeden gelen kaydı dinler. */
export function useFrontContent(): [FrontContent, (c: FrontContent) => void] {
  const [content, setContent] = useState<FrontContent>(defaultFrontContent);

  useEffect(() => {
    setContent(loadFrontContent());
    const onStorage = (e: StorageEvent) => {
      if (e.key === FRONT_CONTENT_KEY) setContent(loadFrontContent());
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  const save = useCallback((next: FrontContent) => {
    setContent(next);
    saveFrontContent(next);
  }, []);

  return [content, save];
}

/** Yüklenen görseli tarayıcıda küçültüp data URL'e çevirir (localStorage kotası için).
 *  mime: "image/webp"/"image/png" şeffaflığı korur (logo için), varsayılan JPEG. */
export function readImageFile(file: File, maxW = 1200, mime = "image/jpeg", quality = 0.82): Promise<string> {
  return new Promise((resolve, reject) => {
    if (!file.type.startsWith("image/")) {
      reject(new Error("Yalnızca görsel dosyaları yüklenebilir (PNG, JPG, WebP, SVG)."));
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      reject(new Error("Dosya çok büyük — en fazla 5 MB yükleyebilirsiniz."));
      return;
    }
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Dosya okunamadı."));
    reader.onload = () => {
      const src = String(reader.result);
      const img = new Image();
      img.onerror = () => reject(new Error("Görsel açılamadı."));
      img.onload = () => {
        const scale = Math.min(1, maxW / img.width);
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement("canvas");
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          resolve(src);
          return;
        }
        ctx.drawImage(img, 0, 0, w, h);
        try {
          resolve(canvas.toDataURL(mime, quality));
        } catch {
          resolve(src);
        }
      };
      img.src = src;
    };
    reader.readAsDataURL(file);
  });
}
