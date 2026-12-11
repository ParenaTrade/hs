import {
  type LucideIcon,
  LayoutDashboard,
  Users,
  ArrowDownToLine,
  ArrowUpFromLine,
  CreditCard,
  UserSearch,
  Wifi,
  Gamepad2,
  IdCard,
  KeyRound,
  ShieldAlert,
  CopyCheck,
  Gift,
  Trophy,
  Dices,
  Ticket,
  Crown,
  Handshake,
  ScrollText,
  LockKeyhole,
  FileText,
  BookOpen,
  Pencil,
  Wallet,
  Headphones,
  LayoutGrid,
  Smartphone,
  Image,
  Share2,
  Banknote,
  UserCog,
  ShieldCheck,
  Bot,
  Mail,
  MessageSquare,
  BadgeCheck,
} from "lucide-react";

export interface MenuItem {
  label: string;
  href: string;
  badgeKey?: PendingKey;
}

export interface MenuSection {
  key: string;
  label: string; // büyük harf görünen bölüm başlığı
  items: MenuItem[];
}

/** Bekleyen iş sayaçları realtime/pending-counts ile eşleşir */
export type PendingKey = "deposit" | "withdrawal" | "kyc" | "support";

export const MENU: MenuSection[] = [
  {
    key: "overview",
    label: "Genel Bakış",
    items: [
      { label: "Panel", href: "/" },
      { label: "CRM", href: "/crm" },
    ],
  },
  {
    key: "finance",
    label: "Finans",
    items: [
      { label: "Yatırım Talepleri", href: "/deposits", badgeKey: "deposit" },
      { label: "Çekim Talepleri", href: "/withdrawals", badgeKey: "withdrawal" },
      { label: "Finans Raporları", href: "/finance-reports" },
      { label: "İşlem Defteri", href: "/transactions" },
      { label: "Bakiye Düzeltmeleri", href: "/corrections" },
      { label: "Ödeme Yöntemleri", href: "/payment-methods" },
      { label: "Cüzdanlar", href: "/wallets" },
    ],
  },
  {
    key: "members",
    label: "Üyeler",
    items: [
      { label: "Müşteriler", href: "/users" },
      { label: "Çevrimiçi Üyeler", href: "/online-members" },
      { label: "Oyundakiler", href: "/live-players" },
      { label: "Kimlik Doğrulama", href: "/kyc", badgeKey: "kyc" },
      { label: "Onay Kodları", href: "/verification-codes" },
      { label: "Destek Talepleri", href: "/support", badgeKey: "support" },
      { label: "Risk & Fraud", href: "/risk-fraud" },
      { label: "Çoklu Hesap", href: "/multi-account" },
    ],
  },
  {
    key: "games",
    label: "Oyun & Bahis",
    items: [
      { label: "Deneme Bonusu Paneli", href: "/deneme-bonusu-panel" },
      { label: "Pragmatic Oyunları", href: "/pragmatic-games" },
      { label: "Spor Bahisleri", href: "/sports-bets" },
      { label: "Casino Oyunları", href: "/casino-games" },
      { label: "Sağlayıcı Yönetimi", href: "/game-providers" },
      { label: "Oyun Kategorileri", href: "/game-categories" },
      { label: "Mobil Uygulama", href: "/mobil-uygulama" },
    ],
  },
  {
    key: "marketing",
    label: "Pazarlama",
    items: [
      { label: "Bonuslar", href: "/bonuses" },
      { label: "Bonus Kodları", href: "/bonus-codes" },
      { label: "Site İçeriği", href: "/site-content" },
      { label: "Kazı Kazan", href: "/kazi-kazan" },
      { label: "VIP Seviyeleri", href: "/vip-levels" },
      { label: "Affiliate", href: "/affiliate" },
      { label: "Ortaklık Talepleri", href: "/referral-claims" },
      { label: "Ortak Ödemeleri", href: "/affiliate-payouts" },
    ],
  },
  {
    key: "system",
    label: "Sistem",
    items: [
      { label: "Operatörler", href: "/operators" },
      { label: "Yetki Şablonları", href: "/permission-templates" },
      { label: "Aktivite Logları", href: "/activity-logs" },
      { label: "Güvenlik (2FA)", href: "/security" },
      { label: "Telegram Bot", href: "/telegram-bot" },
      { label: "SMTP Ayarları", href: "/mail-settings" },
      { label: "SMS Ayarları", href: "/sms-settings" },
      { label: "Doğrulama Ayarları", href: "/verification-settings" },
    ],
  },
];

export const SECTION_ICONS: Record<string, LucideIcon> = {
  overview: LayoutDashboard,
  finance: ArrowDownToLine,
  members: Users,
  games: Gamepad2,
  marketing: Gift,
  system: LockKeyhole,
};

export const ITEM_ICONS: Record<string, LucideIcon> = {
  "/": LayoutDashboard,
  "/crm": UserSearch,
  "/deposits": ArrowDownToLine,
  "/withdrawals": ArrowUpFromLine,
  "/payment-methods": CreditCard,
  "/users": Users,
  "/online-members": Wifi,
  "/live-players": Gamepad2,
  "/kyc": IdCard,
  "/verification-codes": KeyRound,
  "/risk-fraud": ShieldAlert,
  "/multi-account": CopyCheck,
  "/deneme-bonusu-panel": Gift,
  "/sports-bets": Trophy,
  "/casino-games": Dices,
  "/game-providers": Gamepad2,
  "/bonuses": Gift,
  "/bonus-codes": Ticket,
  "/kazi-kazan": Ticket,
  "/vip-levels": Crown,
  "/referral-claims": Handshake,
  "/activity-logs": ScrollText,
  "/security": LockKeyhole,
};

/** Sayfa başlığı — breadcrumb ve <title> için */
export const PAGE_TITLES: Record<string, string> = Object.fromEntries(
  MENU.flatMap((s) => s.items).map((i) => [i.href, i.label]),
);

export function titleForPath(pathname: string): string {
  if (pathname === "/") return "Panel";
  // /users/:id -> Müşteriler
  const base = "/" + pathname.split("/").filter(Boolean)[0];
  return PAGE_TITLES[base] ?? PAGE_TITLES[pathname] ?? "Panel";
}
