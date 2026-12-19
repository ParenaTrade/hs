"use client";

// Oyuncu paneli — bakiye, para yatır/çek, bonus & freespin, profil,
// arkadaş davet ve KYC kimlik doğrulama. Veri /api/member/me'den gelir.

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowDownLeft,
  ArrowUpRight,
  BadgePercent,
  CheckCircle2,
  Coins,
  Copy,
  Gift,
  History,
  IdCard,
  Loader2,
  LogOut,
  Save,
  ShieldCheck,
  Spade,
  UserPlus,
  Users,
  Wallet,
  Zap,
} from "lucide-react";
import { KycImage } from "@/components/kyc-image";

interface MemberProfile {
  id: string;
  username: string;
  email: string | null;
  phone: string | null;
  firstName: string | null;
  lastName: string | null;
  city: string | null;
  birthDate: string | null;
  gender: string | null;
  country: string | null;
  tckn: string | null;
  promoCode: string | null;
  balance: number;
  vipCode: string | null;
  referralOf: string | null;
  status: string;
  verification: string;
  locale: string;
  notes: string | null;
  tags: string[];
  restrictions: Record<string, boolean>;
  isOnline: boolean;
  phoneVerified: boolean;
  phoneVerifiedAt: string | null;
  lastLoginAt: string | null;
  createdAt: string;
  updatedAt: string;
}

type TabId =
  | "overview"
  | "deposit"
  | "withdraw"
  | "bonus"
  | "history"
  | "profile"
  | "invite"
  | "kyc";

const TABS: { id: TabId; label: string; icon: typeof Wallet }[] = [
  { id: "overview", label: "Özet", icon: Wallet },
  { id: "deposit", label: "Para Yatır", icon: ArrowDownLeft },
  { id: "withdraw", label: "Para Çek", icon: ArrowUpRight },
  { id: "bonus", label: "Bonus & Freespin", icon: BadgePercent },
  { id: "history", label: "Geçmiş", icon: History },
  { id: "profile", label: "Profilim", icon: Users },
  { id: "invite", label: "Arkadaş Davet", icon: UserPlus },
  { id: "kyc", label: "KYC Doğrulama", icon: IdCard },
];

const inputCls =
  "h-11 w-full rounded-lg border border-[#1c3a5e] bg-[#0a1a30] px-3.5 text-sm text-white outline-none transition-colors placeholder:text-[#5f7ba3] focus:border-[#33e0f2] focus:ring-2 focus:ring-[#33e0f2]/25";
const labelCls = "mb-1.5 block text-[13px] font-medium text-[#9db4d4]";

const money = (n: number) =>
  new Intl.NumberFormat("tr-TR", { style: "currency", currency: "TRY" }).format(n || 0);

interface Grant {
  id: string;
  source: string;
  amount: number;
  balance: number;
  turnsUsed: number;
  status: string;
  grantedAt: string;
}

const grantLabel = (source: string) =>
  source === "trial"
    ? "Deneme Bonusu"
    : source === "code"
      ? "Freespin"
      : source === "promotion"
        ? "Bonus Kodu"
        : "Manuel Bonus";

/* members sütunları — Türkçe gösterim yardımcıları */

const fmtDate = (v?: string | null) =>
  v ? new Date(v).toLocaleString("tr-TR", { dateStyle: "medium", timeStyle: "short" }) : "—";

const fmtDay = (v?: string | null) => (v ? new Date(v).toLocaleDateString("tr-TR") : "—");

const STATUS_TR: Record<string, string> = {
  active: "Aktif",
  suspended: "Askıya alındı",
  deleted: "Silinmiş",
};

const VERIFY_TR: Record<string, string> = {
  unverified: "Doğrulanmadı",
  pending: "İnceleniyor",
  verified: "Doğrulandı",
  rejected: "Reddedildi",
};

const GENDER_TR: Record<string, string> = {
  male: "Erkek",
  female: "Kadın",
  other: "Diğer",
};

const LOCALE_TR: Record<string, string> = { tr: "Türkçe", en: "İngilizce" };

const RESTRICTION_TR: Record<string, string> = {
  deposit: "Yatırım",
  withdrawal: "Çekim",
  bonus: "Bonus",
};

function restrictionText(r: Record<string, boolean>): React.ReactNode {
  const keys = Object.keys(r ?? {});
  if (keys.length === 0) return "Kısıtlama yok";
  return (
    <span className="flex flex-wrap justify-end gap-1.5">
      {keys.map((k) => (
        <span
          key={k}
          className={`rounded px-2 py-0.5 text-[11.5px] font-bold ${
            r[k] ? "bg-[#4ade80]/15 text-[#4ade80]" : "bg-[#f87171]/15 text-[#f87171]"
          }`}
        >
          {RESTRICTION_TR[k] ?? k}: {r[k] ? "Açık" : "Kapalı"}
        </span>
      ))}
    </span>
  );
}

export function PanelView() {
  const router = useRouter();
  const [member, setMember] = useState<MemberProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<TabId>("overview");
  const [toast, setToast] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const notify = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast((t) => (t === msg ? null : t)), 2600);
  }, []);

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/member/me", { cache: "no-store" });
      if (res.status === 401) {
        router.replace("/front/login");
        return;
      }
      const data = await res.json();
      if (data.ok) setMember(data.member);
    } catch {
      /* çevrimdışı — panel yine de açılır */
    } finally {
      setLoading(false);
    }
  }, [router]);

  useEffect(() => {
    void load();
  }, [load]);

  async function logout() {
    await fetch("/api/member/logout", { method: "POST" });
    router.replace("/front");
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center gap-2 py-24 text-[#9db4d4]">
        <Loader2 className="size-5 animate-spin" /> Panel yükleniyor…
      </div>
    );
  }

  if (!member) return null;

  return (
    <div className="space-y-5">
      {/* Başlık + bakiye */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#1c3a5e] bg-gradient-to-r from-[#123057] to-[#0a1a30] p-4">
        <div>
          <p className="text-[13px] text-[#7e97bd]">Hoş geldin,</p>
          <h1 className="text-xl font-black">{member.username}</h1>
          <div className="mt-1.5 flex flex-wrap items-center gap-2 text-[12px]">
            <span className="rounded bg-[#33e0f2]/15 px-2 py-0.5 font-bold text-[#33e0f2]">
              VIP {member.vipCode ?? "BRONZ"}
            </span>
            <span
              className={`rounded px-2 py-0.5 font-bold ${
                member.phoneVerified
                  ? "bg-[#4ade80]/15 text-[#4ade80]"
                  : "bg-[#e8b84b]/15 text-[#e8b84b]"
              }`}
            >
              {member.phoneVerified ? "Telefon Doğrulandı" : "Telefon Bekliyor"}
            </span>
            <span
              className={`rounded px-2 py-0.5 font-bold ${
                member.verification === "verified"
                  ? "bg-[#4ade80]/15 text-[#4ade80]"
                  : member.verification === "rejected"
                    ? "bg-[#f87171]/15 text-[#f87171]"
                    : "bg-[#7e97bd]/15 text-[#9db4d4]"
              }`}
            >
              KYC: {kycLabel(member.verification)}
            </span>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <div className="text-right">
            <p className="text-[12px] text-[#7e97bd]">Bakiyeniz</p>
            <p className="text-2xl font-black text-[#e8b84b]">{money(member.balance)}</p>
          </div>
          <button
            type="button"
            onClick={logout}
            className="flex h-10 items-center gap-1.5 rounded-lg border border-[#1c3a5e] px-3 text-[13px] text-[#9db4d4] transition-colors hover:border-[#f87171] hover:text-[#f87171]"
          >
            <LogOut className="size-4" /> Çıkış
          </button>
        </div>
      </div>

      {/* Sekmeler */}
      <div className="flex gap-1 overflow-x-auto rounded-xl border border-[#1c3a5e] bg-[#0d2142] p-1.5">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`flex shrink-0 items-center gap-1.5 rounded-lg px-3.5 py-2 text-[13px] font-medium transition-colors ${
              tab === t.id
                ? "bg-[#33e0f2] text-[#061224]"
                : "text-[#9db4d4] hover:bg-white/10 hover:text-white"
            }`}
          >
            <t.icon className="size-4" /> {t.label}
          </button>
        ))}
      </div>

      <div className="rounded-xl border border-[#1c3a5e] bg-[#0d2142] p-4">
        {tab === "overview" && (
          <OverviewTab member={member} notify={notify} onRefresh={load} setBusy={setBusy} busy={busy} />
        )}
        {tab === "deposit" && <DepositTab notify={notify} />}
        {tab === "withdraw" && <WithdrawTab member={member} notify={notify} onRefresh={load} />}
        {tab === "bonus" && <BonusTab notify={notify} onRefresh={load} />}
        {tab === "history" && <HistoryTab onGoDeposit={() => setTab("deposit")} />}
        {tab === "profile" && <ProfileTab member={member} notify={notify} />}
        {tab === "invite" && <InviteTab member={member} notify={notify} />}
        {tab === "kyc" && <KycTab notify={notify} onRefresh={load} />}
      </div>

      {toast && (
        <div
          role="status"
          className="fixed bottom-20 left-1/2 z-50 -translate-x-1/2 rounded-lg border border-[#33e0f2]/40 bg-[#0f2748] px-4 py-2.5 text-[13px] font-medium text-white shadow-[0_8px_24px_rgba(0,0,0,0.5)]"
        >
          {toast}
        </div>
      )}
    </div>
  );
}

function kycLabel(v: string) {
  return v === "verified"
    ? "Onaylandı"
    : v === "pending"
      ? "İnceleniyor"
      : v === "rejected"
        ? "Reddedildi"
        : "Doğrulanmadı";
}

/* ── Özet ─────────────────────────────────────────────────────────── */

function OverviewTab({
  member,
  notify,
  onRefresh,
  setBusy,
  busy,
}: {
  member: MemberProfile;
  notify: (m: string) => void;
  onRefresh: () => void;
  setBusy: (b: boolean) => void;
  busy: boolean;
}) {
  const quick: { label: string; icon: typeof Zap; msg?: string; href?: string }[] = [
    { label: "Spor Bahsi", icon: Zap, href: "/front/sports", msg: "Spor bahis sayfasına gidiliyor…" },
    {
      label: "Canlı Oyun",
      icon: Spade,
      href: "/front/live-casino",
      msg: "Canlı casino sayfasına gidiliyor…",
    },
    { label: "Deneme Bonusu", icon: Gift, msg: "Deneme bonusu talebiniz alındı." },
    { label: "Slot Oyunları", icon: Coins, href: "/front/slot", msg: "Slot casino sayfasına gidiliyor…" },
  ];

  const router = useRouter();

  async function claimTrial() {
    setBusy(true);
    try {
      const res = await fetch("/api/member/bonus", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "trial" }),
      });
      const data = await res.json();
      notify(res.ok ? data.message ?? "Deneme bonusu hesabınıza tanımlandı." : data.error);
      if (res.ok) onRefresh();
    } catch {
      notify("Bağlantı hatası, tekrar deneyin.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {quick.map((q) => (
          <button
            key={q.label}
            type="button"
            onClick={() => {
              if (q.label === "Deneme Bonusu") {
                void claimTrial();
                return;
              }
              if (q.href) {
                router.push(q.href);
                return;
              }
              notify(q.msg ?? "Hazırlanıyor…");
            }}
            disabled={busy && q.label === "Deneme Bonusu"}
            className="flex flex-col items-start gap-2 rounded-xl border border-[#1c3a5e] bg-[#0a1a30] p-4 text-left transition-colors hover:border-[#33e0f2] disabled:opacity-60"
          >
            <span className="flex size-9 items-center justify-center rounded-lg bg-[#33e0f2]/15 text-[#33e0f2]">
              <q.icon className="size-5" />
            </span>
            <span className="text-sm font-bold">{q.label}</span>
            <span className="text-[12px] text-[#7e97bd]">
              {q.label === "Deneme Bonusu" ? "Tek seferlik · hemen al" : "Hemen oyna"}
            </span>
          </button>
        ))}
      </div>

      <div className="rounded-xl border border-[#1c3a5e] bg-[#0a1a30] p-4">
        <h2 className="mb-3 text-[15px] font-bold text-[#e8b84b]">Hesap Durumu</h2>
        <dl className="grid gap-x-6 gap-y-2 text-sm sm:grid-cols-2">
          <Row k="Kullanıcı adı" v={member.username} />
          <Row k="E-posta" v={member.email ?? "—"} />
          <Row k="Telefon" v={member.phone ?? "—"} />
          <Row k="Ad Soyad" v={[member.firstName, member.lastName].filter(Boolean).join(" ") || "—"} />
          <Row k="Şehir" v={member.city ?? "—"} />
          <Row k="Ülke" v={member.country ?? "—"} />
          <Row k="Üyelik tarihi" v={new Date(member.createdAt).toLocaleDateString("tr-TR")} />
          <Row k="Promosyon kodu" v={member.promoCode ?? "—"} />
        </dl>
      </div>
    </div>
  );
}

function Row({ k, v }: { k: string; v: string }) {
  return (
    <div className="flex justify-between gap-3 border-b border-[#1c3a5e]/60 py-1.5">
      <dt className="text-[#7e97bd]">{k}</dt>
      <dd className="text-right font-medium text-white">{v}</dd>
    </div>
  );
}

/* ── Para yatır ───────────────────────────────────────────────────── */

/** Yedek liste: /api/front/payments boş dönerse (tablo boş/hata) kullanılır. */
const FALLBACK_METHODS = [
  { value: "bank", label: "Banka Havalesi / EFT", min: 50, max: 100000 },
  { value: "card", label: "Kredi Kartı", min: 100, max: 50000 },
  { value: "crypto", label: "Kripto (USDT)", min: 200, max: 250000 },
  { value: "wallet", label: "Dijital Cüzdan", min: 50, max: 50000 },
];

function DepositTab({ notify }: { notify: (m: string) => void }) {
  const [amount, setAmount] = useState("");
  const [method, setMethod] = useState(FALLBACK_METHODS[0].value);
  const [methods, setMethods] = useState(FALLBACK_METHODS);
  const [busy, setBusy] = useState(false);

  // Aktif ödeme yöntemlerini DB'den çek (Admin > Ödeme Yöntemleri).
  useEffect(() => {
    let alive = true;
    fetch("/api/front/payments")
      .then((r) => r.json())
      .then((d: { methods?: typeof FALLBACK_METHODS }) => {
        if (!alive || !Array.isArray(d?.methods) || d.methods.length === 0) return;
        setMethods(d.methods);
        setMethod((prev) => (d.methods!.some((m) => m.value === prev) ? prev : d.methods![0].value));
      })
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, []);

  const selected = methods.find((m) => m.value === method);
  const minAmount = selected?.min ?? 50;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const value = Number(String(amount).replace(",", "."));
    if (!value || value <= 0) return notify("Geçerli bir tutar girin.");
    if (value < minAmount)
      return notify(`Minimum yatırım tutarı bu yöntem için ${minAmount} ₺'dir.`);
    if (selected?.max && value > selected.max)
      return notify(`Bu yöntem için maksimum yatırım ${selected.max} ₺'dir.`);
    setBusy(true);
    try {
      const res = await fetch("/api/member/transaction", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ type: "deposit", amount: value, method }),
      });
      const data = await res.json();
      notify(res.ok ? data.message ?? "Yatırım talebiniz alındı." : data.error);
    } catch {
      notify("Bağlantı hatası, tekrar deneyin.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="max-w-md space-y-3.5">
      <h2 className="text-[15px] font-bold text-[#e8b84b]">Para Yatır</h2>
      <div>
        <label className={labelCls} htmlFor="dp-method">Yöntem</label>
        <select id="dp-method" value={method} onChange={(e) => setMethod(e.target.value)} className={inputCls}>
          {methods.map((m) => (
            <option key={m.value} value={m.value}>
              {m.label}
            </option>
          ))}
        </select>
        {selected && (
          <p className="mt-1.5 text-[11.5px] text-[#5f7ba3]">
            Min {selected.min.toLocaleString("tr-TR")} ₺ · Max {selected.max.toLocaleString("tr-TR")} ₺
          </p>
        )}
      </div>
      <div>
        <label className={labelCls} htmlFor="dp-amount">Tutar (₺)</label>
        <input
          id="dp-amount"
          type="number"
          min={50}
          step="0.01"
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
          placeholder="Min. 50,00"
          className={inputCls}
        />
      </div>
      <button
        type="submit"
        disabled={busy}
        className="flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-[#4ade80] text-sm font-bold text-[#061224] transition-colors hover:bg-[#6ee7a0] disabled:opacity-60"
      >
        {busy && <Loader2 className="size-4 animate-spin" />} Yatırım Yap
      </button>
      <p className="text-[12px] text-[#7e97bd]">
        Yatırım talebiniz incelemeye alınır; onaylanan tutar bakiyenize eklenir. Bonus
        kodunuz varsa Bonus sekmesinden tanımlayın.
      </p>
    </form>
  );
}

/* ── Para çek ─────────────────────────────────────────────────────── */

function WithdrawTab({
  member,
  notify,
  onRefresh,
}: {
  member: MemberProfile;
  notify: (m: string) => void;
  onRefresh: () => void;
}) {
  const [amount, setAmount] = useState("");
  const [iban, setIban] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const value = Number(String(amount).replace(",", "."));
    if (!value || value <= 0) return notify("Geçerli bir tutar girin.");
    if (value > member.balance) return notify("Bakiyeniz yetersiz.");
    if (value < 100) return notify("Minimum çekim tutarı ₺100'dür.");
    if (member.verification !== "verified")
      return notify("Çekim için KYC kimlik doğrulamanızı tamamlamalısınız.");
    if (!iban.trim()) return notify("IBAN zorunludur.");
    setBusy(true);
    try {
      const res = await fetch("/api/member/transaction", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ type: "withdrawal", amount: value, iban: iban.trim() }),
      });
      const data = await res.json();
      notify(res.ok ? data.message ?? "Çekim talebiniz alındı." : data.error);
      if (res.ok) {
        setAmount("");
        onRefresh();
      }
    } catch {
      notify("Bağlantı hatası, tekrar deneyin.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="max-w-md space-y-3.5">
      <h2 className="text-[15px] font-bold text-[#e8b84b]">Para Çek</h2>
      <div className="rounded-lg border border-[#1c3a5e] bg-[#0a1a30] px-3 py-2 text-[13px] text-[#9db4d4]">
        Kullanılabilir bakiye:{" "}
        <span className="font-bold text-[#e8b84b]">{money(member.balance)}</span>
      </div>
      <div>
        <label className={labelCls} htmlFor="wd-amount">Tutar (₺)</label>
        <input
          id="wd-amount"
          type="number"
          min={100}
          step="0.01"
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
          placeholder="Min. 100,00"
          className={inputCls}
        />
      </div>
      <div>
        <label className={labelCls} htmlFor="wd-iban">IBAN</label>
        <input
          id="wd-iban"
          type="text"
          value={iban}
          onChange={(e) => setIban(e.target.value.toUpperCase())}
          placeholder="TR00 0000 0000 0000 0000 0000 00"
          className={inputCls}
        />
      </div>
      <button
        type="submit"
        disabled={busy}
        className="flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-[#33e0f2] text-sm font-bold text-[#061224] transition-colors hover:bg-[#5feaf8] disabled:opacity-60"
      >
        {busy && <Loader2 className="size-4 animate-spin" />} Çekim Talebi Oluştur
      </button>
      <p className="text-[12px] text-[#7e97bd]">
        Güvenliğiniz için çekim işlemleri KYC doğrulaması tamamlanmış hesaplarda yapılır.
      </p>
    </form>
  );
}

/* ── Bonus & Freespin ─────────────────────────────────────────────── */

function BonusTab({
  notify,
  onRefresh,
}: {
  notify: (m: string) => void;
  onRefresh: () => void;
}) {
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [grants, setGrants] = useState<Grant[]>([]);
  const [total, setTotal] = useState(0);

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/member/bonus", { cache: "no-store" });
      if (!res.ok) return;
      const data = await res.json();
      if (data.ok) {
        setGrants(Array.isArray(data.grants) ? data.grants : []);
        setTotal(Number(data.total ?? 0));
      }
    } catch {
      /* çevrimdışı — liste boş kalır */
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function submit(action: "code" | "freespin") {
    if (action === "code" && !code.trim()) return notify("Bonus kodu girin.");
    setBusy(true);
    try {
      const res = await fetch("/api/member/bonus", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, code: code.trim() }),
      });
      const data = await res.json();
      notify(res.ok ? data.message ?? "İşlem tamamlandı." : data.error);
      if (res.ok) {
        setCode("");
        onRefresh();
        void load();
      }
    } catch {
      notify("Bağlantı hatası, tekrar deneyin.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="max-w-md space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-[15px] font-bold text-[#e8b84b]">Bonus &amp; Freespin</h2>
        <span className="rounded-lg bg-[#e8b84b]/15 px-2.5 py-1 text-[13px] font-black text-[#e8b84b]">
          Bonus bakiyesi: {money(total)}
        </span>
      </div>

      {/* Aktif bonus kayıtları */}
      <div className="space-y-2 rounded-xl border border-[#1c3a5e] bg-[#0a1a30] p-4">
        <p className="text-sm font-bold">Aktif Bonuslar</p>
        {grants.length === 0 ? (
          <p className="text-[12.5px] text-[#7e97bd]">Henüz tanımlı bonusunuz yok.</p>
        ) : (
          grants.map((g) => (
            <div
              key={g.id}
              className="flex items-center justify-between gap-3 rounded-lg border border-[#1c3a5e] bg-[#0d2142] px-3 py-2"
            >
              <div className="min-w-0">
                <p className="truncate text-[13px] font-bold">{grantLabel(g.source)}</p>
                <p className="text-[11.5px] text-[#7e97bd]">
                  {new Date(g.grantedAt).toLocaleString("tr-TR")}
                  {g.source === "code" ? ` · ${g.turnsUsed} tur` : ""}
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                <span className="text-[13px] font-black text-[#33e0f2]">
                  {g.source === "code" ? "50 FS" : money(g.balance)}
                </span>
                <span
                  className={`rounded px-1.5 py-0.5 text-[10.5px] font-bold ${
                    g.status === "active"
                      ? "bg-[#4ade80]/15 text-[#4ade80]"
                      : "bg-[#7e97bd]/15 text-[#9db4d4]"
                  }`}
                >
                  {g.status === "active" ? "Aktif" : g.status}
                </span>
              </div>
            </div>
          ))
        )}
      </div>

      <div className="space-y-3 rounded-xl border border-[#1c3a5e] bg-[#0a1a30] p-4">
        <div>
          <label className={labelCls} htmlFor="bn-code">Bonus Kodu</label>
          <input
            id="bn-code"
            type="text"
            value={code}
            onChange={(e) => setCode(e.target.value.toUpperCase())}
            placeholder="Örn. WELCOME500"
            className={inputCls}
          />
        </div>
        <button
          type="button"
          onClick={() => void submit("code")}
          disabled={busy}
          className="flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-[#e8b84b] text-sm font-bold text-[#061224] transition-colors hover:bg-[#f2c966] disabled:opacity-60"
        >
          {busy ? <Loader2 className="size-4 animate-spin" /> : <BadgePercent className="size-4" />}
          Bonusu Al
        </button>
      </div>

      <div className="space-y-3 rounded-xl border border-[#1c3a5e] bg-[#0a1a30] p-4">
        <div>
          <p className="text-sm font-bold">Ücretsiz Dönüş (Freespin)</p>
          <p className="mt-1 text-[12.5px] text-[#7e97bd]">
            Hesabınıza tanımlı freespin varsa tek tıkla aktifleştirin.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void submit("freespin")}
          disabled={busy}
          className="flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-[#33e0f2] text-sm font-bold text-[#061224] transition-colors hover:bg-[#5feaf8] disabled:opacity-60"
        >
          {busy ? <Loader2 className="size-4 animate-spin" /> : <Gift className="size-4" />}
          Freespin Al
        </button>
      </div>
    </div>
  );
}

/* ── Geçmiş — bahis ve işlem geçmişi (gerçek veri: /api/member/bet) ── */

interface HistoryBet {
  id: string;
  market: string;
  selection: string;
  stake: number;
  odds: number;
  payout: number;
  status: string;
  createdAt: string;
}

interface HistoryTxn {
  id: string;
  type: string;
  amount: number;
  status: string;
  provider: string;
  createdAt: string;
}

const TXN_TR: Record<string, string> = {
  deposit: "Yatırım",
  withdrawal: "Çekim",
  bet: "Bahis",
  win: "Kazanç",
  refund: "İade",
  bonus: "Bonus",
};

function HistoryTab({ onGoDeposit }: { onGoDeposit: () => void }) {
  const router = useRouter();
  const [bets, setBets] = useState<HistoryBet[] | null>(null);
  const [txns, setTxns] = useState<HistoryTxn[] | null>(null);
  const [error, setError] = useState("");
  const [reload, setReload] = useState(0);

  useEffect(() => {
    let alive = true;
    setError("");
    setBets(null);
    setTxns(null);
    fetch("/api/member/bet", { cache: "no-store" })
      .then(async (res) => {
        if (!alive) return;
        const data = (await res.json().catch(() => ({}))) as {
          ok?: boolean;
          bets?: HistoryBet[];
          transactions?: HistoryTxn[];
          error?: string;
        };
        if (!res.ok || !data.ok) {
          setError(data.error ?? "Geçmiş yüklenemedi.");
          return;
        }
        setBets(data.bets ?? []);
        setTxns(data.transactions ?? []);
      })
      .catch(() => {
        if (alive) setError("Ağ hatası — tekrar deneyin.");
      });
    return () => {
      alive = false;
    };
  }, [reload]);

  if (error) {
    return (
      <div className="space-y-3 py-8 text-center">
        <p className="text-[13.5px] text-[#f87171]">{error}</p>
        <button
          type="button"
          onClick={() => setReload((r) => r + 1)}
          className="h-9 rounded-[5px] border border-[#1c3a5e] px-5 text-sm font-bold text-[#9db4d4] transition-colors hover:border-[#33e0f2] hover:text-white"
        >
          Tekrar Dene
        </button>
      </div>
    );
  }

  if (bets === null || txns === null) {
    return (
      <div className="flex items-center justify-center gap-2 py-10 text-[13px] text-[#7e97bd]">
        <Loader2 className="size-4 animate-spin" /> Geçmiş yükleniyor…
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-[15px] font-bold text-[#e8b84b]">İşlem Geçmişi</h2>
        <button
          type="button"
          onClick={() => setReload((r) => r + 1)}
          className="h-8 rounded-lg border border-[#1c3a5e] px-3 text-[12.5px] font-bold text-[#9db4d4] transition-colors hover:border-[#33e0f2] hover:text-white"
        >
          Yenile
        </button>
      </div>

      {/* Bahisler */}
      <section className="space-y-2">
        <h3 className="text-[13px] font-black text-[#e8b84b]">Bahisler</h3>
        {bets.length === 0 ? (
          <div className="rounded-xl border border-[#1c3a5e] bg-[#0a1a30] px-4 py-8 text-center">
            <p className="text-[13px] text-[#9db4d4]">
              Henüz bahsiniz yok — oran seçerek ilk kuponunuzu oynayın.
            </p>
            <button
              type="button"
              onClick={() => router.push("/front/sports")}
              className="mt-3 h-9 rounded-[5px] bg-[#e8b84b] px-5 text-sm font-black text-[#061224] transition-colors hover:bg-[#f2c966]"
            >
              Bahis Oyna
            </button>
          </div>
        ) : (
          <ul className="space-y-2">
            {bets.map((b) => (
              <li key={b.id} className="rounded-xl border border-[#1c3a5e] bg-[#0a1a30] px-3.5 py-3 text-[12.5px]">
                <div className="flex items-center justify-between gap-2">
                  <span className="truncate font-bold text-white">{b.market}</span>
                  <span
                    className={`shrink-0 rounded px-1.5 py-0.5 text-[11px] font-black ${
                      b.status === "Kazandı"
                        ? "bg-[#4ade80]/15 text-[#4ade80]"
                        : b.status === "Kaybetti"
                          ? "bg-[#f87171]/15 text-[#f87171]"
                          : "bg-[#e8b84b]/15 text-[#e8b84b]"
                    }`}
                  >
                    {b.status}
                  </span>
                </div>
                <p className="mt-0.5 truncate text-[#9db4d4]">{b.selection}</p>
                <div className="mt-1 flex flex-wrap gap-x-4 gap-y-0.5 text-[11.5px] text-[#7e97bd]">
                  <span>
                    Tutar: <b className="text-white">{money(b.stake)}</b>
                  </span>
                  <span>
                    Oran: <b className="text-[#33e0f2]">{b.odds.toFixed(2)}</b>
                  </span>
                  <span>
                    Olası: <b className="text-[#4ade80]">{money(b.payout)}</b>
                  </span>
                  <span>{fmtDate(b.createdAt)}</span>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Para işlemleri */}
      <section className="space-y-2">
        <h3 className="text-[13px] font-black text-[#e8b84b]">Para İşlemleri</h3>
        {txns.length === 0 ? (
          <div className="rounded-xl border border-[#1c3a5e] bg-[#0a1a30] px-4 py-8 text-center">
            <p className="text-[13px] text-[#9db4d4]">Henüz yatırım/çekim işleminiz yok.</p>
            <button
              type="button"
              onClick={onGoDeposit}
              className="mt-3 h-9 rounded-[5px] bg-[#33e0f2] px-5 text-sm font-black text-[#061224] transition-colors hover:bg-[#5feaf8]"
            >
              Para Yatır
            </button>
          </div>
        ) : (
          <ul className="space-y-2">
            {txns.map((t) => (
              <li
                key={t.id}
                className="flex items-center justify-between gap-3 rounded-xl border border-[#1c3a5e] bg-[#0a1a30] px-3.5 py-3 text-[12.5px]"
              >
                <div className="min-w-0">
                  <p className="truncate font-bold text-white">
                    {TXN_TR[t.type] ?? t.type}
                    {t.provider ? ` · ${t.provider}` : ""}
                  </p>
                  <p className="text-[11.5px] text-[#7e97bd]">{fmtDate(t.createdAt)}</p>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <span className={`font-black ${t.amount < 0 ? "text-[#f87171]" : "text-[#4ade80]"}`}>
                    {t.amount < 0 ? "" : "+"}
                    {money(t.amount)}
                  </span>
                  <span
                    className={`rounded px-1.5 py-0.5 text-[11px] font-bold ${
                      t.status === "Onaylandı" || t.status === "Tamamlandı"
                        ? "bg-[#4ade80]/15 text-[#4ade80]"
                        : t.status === "Reddedildi"
                          ? "bg-[#f87171]/15 text-[#f87171]"
                          : "bg-[#e8b84b]/15 text-[#e8b84b]"
                    }`}
                  >
                    {t.status}
                  </span>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

/* ── Profil ───────────────────────────────────────────────────────── */

function ProfileTab({ member, notify }: { member: MemberProfile; notify: (m: string) => void }) {
  /* Şifre değiştirme — eski şifre (yıldızlı) + yeni şifre (tekrar) + SMS kodu */
  const [pw, setPw] = useState({ current: "", next: "", confirm: "", code: "" });
  const [sending, setSending] = useState(false);
  const [busy, setBusy] = useState(false);
  const [cooldown, setCooldown] = useState(0);

  const setPwField =
    (k: keyof typeof pw) => (e: React.ChangeEvent<HTMLInputElement>) =>
      setPw((p) => ({ ...p, [k]: e.target.value }));

  async function sendCode() {
    if (!member.phone) return notify("Kayıtlı telefonunuz yok, önce telefonunuzu tanımlayın.");
    setSending(true);
    try {
      const res = await fetch("/api/member/password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "send-code" }),
      });
      const data = await res.json();
      notify(res.ok ? (data.message ?? "Doğrulama kodu gönderildi.") : data.error);
      if (res.ok) {
        setCooldown(60);
        const timer = window.setInterval(() => {
          setCooldown((c) => {
            if (c <= 1) window.clearInterval(timer);
            return Math.max(0, c - 1);
          });
        }, 1000);
      }
    } catch {
      notify("Bağlantı hatası, tekrar deneyin.");
    } finally {
      setSending(false);
    }
  }

  async function changePassword(e: React.FormEvent) {
    e.preventDefault();
    if (!pw.current) return notify("Mevcut şifrenizi girin.");
    if (pw.next.length < 8) return notify("Yeni şifre en az 8 karakter olmalı.");
    if (pw.next !== pw.confirm) return notify("Yeni şifreler eşleşmiyor.");
    if (pw.code.replace(/\D/g, "").length !== 6) return notify("6 haneli doğrulama kodunu girin.");
    setBusy(true);
    try {
      const res = await fetch("/api/member/password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "change",
          currentPassword: pw.current,
          newPassword: pw.next,
          code: pw.code.replace(/\D/g, ""),
        }),
      });
      const data = await res.json();
      notify(res.ok ? (data.message ?? "Şifreniz değiştirildi.") : data.error);
      if (res.ok) {
        setPw({ current: "", next: "", confirm: "", code: "" });
        setCooldown(0);
      }
    } catch {
      notify("Bağlantı hatası, tekrar deneyin.");
    } finally {
      setBusy(false);
    }
  }

  // members tablosundaki tüm veriler — salt okunur, sütun adı yok
  const rows: { k: string; v: React.ReactNode }[] = [
    { k: "Üye ID", v: <span className="break-all font-mono text-[11.5px]">{member.id}</span> },
    { k: "Kullanıcı adı", v: member.username },
    { k: "E-posta", v: member.email || "—" },
    { k: "Telefon", v: member.phone || "—" },
    {
      k: "Telefon doğrulama",
      v: member.phoneVerified ? (
        <span className="font-bold text-[#4ade80]">Doğrulandı</span>
      ) : (
        <span className="font-bold text-[#e8b84b]">Doğrulanmadı</span>
      ),
    },
    { k: "Ad", v: member.firstName || "—" },
    { k: "Soyad", v: member.lastName || "—" },
    { k: "Doğum tarihi", v: fmtDay(member.birthDate) },
    { k: "Cinsiyet", v: GENDER_TR[member.gender ?? ""] ?? "—" },
    { k: "Şehir", v: member.city || "—" },
    { k: "Ülke", v: member.country || "—" },
    { k: "T.C. kimlik no", v: member.tckn || "—" },
    { k: "Promosyon kodu", v: member.promoCode || "—" },
    { k: "Bakiye", v: <span className="font-bold text-[#33e0f2]">{money(member.balance)}</span> },
    { k: "VIP kodu", v: member.vipCode || "—" },
    {
      k: "Referans veren",
      v: member.referralOf ? (
        <span className="break-all font-mono text-[11.5px]">{member.referralOf}</span>
      ) : (
        "Yok"
      ),
    },
    {
      k: "Hesap durumu",
      v: (
        <span
          className={`rounded px-2 py-0.5 text-[12px] font-bold ${
            member.status === "active"
              ? "bg-[#4ade80]/15 text-[#4ade80]"
              : "bg-[#f87171]/15 text-[#f87171]"
          }`}
        >
          {STATUS_TR[member.status] ?? member.status}
        </span>
      ),
    },
    {
      k: "KYC / kimlik doğrulama",
      v: (
        <span
          className={`rounded px-2 py-0.5 text-[12px] font-bold ${
            member.verification === "verified"
              ? "bg-[#4ade80]/15 text-[#4ade80]"
              : member.verification === "rejected"
                ? "bg-[#f87171]/15 text-[#f87171]"
                : "bg-[#e8b84b]/15 text-[#e8b84b]"
          }`}
        >
          {VERIFY_TR[member.verification] ?? member.verification}
        </span>
      ),
    },
    { k: "Dil", v: LOCALE_TR[member.locale] ?? member.locale },
    { k: "Çevrimiçi", v: member.isOnline ? "Evet" : "Hayır" },
    { k: "Son giriş", v: fmtDate(member.lastLoginAt) },
    { k: "Kayıt tarihi", v: fmtDate(member.createdAt) },
    { k: "Son güncelleme", v: fmtDate(member.updatedAt) },
    {
      k: "Etiketler",
      v: member.tags.length ? (
        <span className="flex flex-wrap gap-1.5">
          {member.tags.map((t) => (
            <span key={t} className="rounded bg-[#33e0f2]/15 px-2 py-0.5 text-[11.5px] font-bold text-[#33e0f2]">
              {t}
            </span>
          ))}
        </span>
      ) : (
        "—"
      ),
    },
    { k: "Kısıtlamalar", v: restrictionText(member.restrictions) },
    { k: "Yönetici notu", v: member.notes || "—" },
  ];

  return (
    <div className="space-y-6">
      {/* Salt okunur üye bilgi tablosu — sayfayı tam genişlikte doldurur */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-[15px] font-bold text-[#e8b84b]">Üye Hesap Bilgileri</h2>
          <span className="rounded-lg bg-[#16345c] px-2.5 py-1 text-[11.5px] font-bold text-[#9db4d4]">
            Tüm veriler salt okunurdur
          </span>
        </div>
        <dl className="grid gap-x-10 overflow-hidden rounded-xl border border-[#1c3a5e] bg-[#0a1a30] md:grid-cols-2 xl:grid-cols-3">
          {rows.map((r) => (
            <div
              key={r.k}
              className="flex items-start justify-between gap-3 border-b border-[#132b4d] px-4 py-2.5 text-[13px]"
            >
              <dt className="shrink-0 text-[#7e97bd]">{r.k}</dt>
              <dd className="min-w-0 text-right text-[#dbe6f7]">{r.v}</dd>
            </div>
          ))}
        </dl>
      </section>

      {/* Şifre değiştirme — eski şifre + yeni şifre (tekrar) + SMS doğrulama kodu */}
      <form onSubmit={changePassword} className="max-w-xl space-y-3.5">
        <h2 className="text-[15px] font-bold text-[#e8b84b]">Şifremi Değiştir</h2>

        <div>
          <label className={labelCls} htmlFor="pw-current">Mevcut şifre</label>
          <input
            id="pw-current"
            type="password"
            autoComplete="current-password"
            placeholder="••••••••"
            value={pw.current}
            onChange={setPwField("current")}
            className={inputCls}
          />
        </div>
        <div>
          <label className={labelCls} htmlFor="pw-next">Yeni şifre</label>
          <input
            id="pw-next"
            type="password"
            autoComplete="new-password"
            placeholder="En az 8 karakter"
            value={pw.next}
            onChange={setPwField("next")}
            className={inputCls}
          />
        </div>
        <div>
          <label className={labelCls} htmlFor="pw-confirm">Yeni şifre (tekrar)</label>
          <input
            id="pw-confirm"
            type="password"
            autoComplete="new-password"
            placeholder="Yeni şifreyi tekrar girin"
            value={pw.confirm}
            onChange={setPwField("confirm")}
            className={inputCls}
          />
        </div>

        <div>
          <label className={labelCls} htmlFor="pw-code">Doğrulama kodu</label>
          <div className="flex gap-2">
            <input
              id="pw-code"
              inputMode="numeric"
              maxLength={6}
              placeholder="6 haneli SMS kodu"
              value={pw.code}
              onChange={setPwField("code")}
              className={`${inputCls} tracking-[0.4em]`}
            />
            <button
              type="button"
              onClick={() => void sendCode()}
              disabled={sending || cooldown > 0}
              className="h-11 shrink-0 rounded-lg border border-[#33e0f2] px-4 text-[13px] font-bold text-[#33e0f2] transition-colors hover:bg-[#33e0f2]/10 disabled:opacity-50"
            >
              {sending ? (
                <Loader2 className="size-4 animate-spin" />
              ) : cooldown > 0 ? (
                `${cooldown} sn`
              ) : (
                "Kod Gönder"
              )}
            </button>
          </div>
          <p className="mt-1.5 text-[12px] text-[#7e97bd]">
            Kod, kayıtlı telefon numaranıza gönderilir. Kodu girip onaylayın.
          </p>
        </div>

        <button
          type="submit"
          disabled={busy}
          className="flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-[#e8b84b] text-sm font-bold text-[#061224] transition-colors hover:bg-[#f2c966] disabled:opacity-60"
        >
          {busy ? <Loader2 className="size-4 animate-spin" /> : <Save className="size-4" />}
          Onayla
        </button>
        <p className="text-[12px] text-[#7e97bd]">
          Şifrenizi değiştirdikten sonra yeni şifrenizle giriş yapın. Emin değilseniz Kod Gönder ile
          doğrulama kodu alın.
        </p>
      </form>
    </div>
  );
}

/* ── Arkadaş davet ────────────────────────────────────────────────── */

function InviteTab({ member, notify }: { member: MemberProfile; notify: (m: string) => void }) {
  const link = `${window.location.origin}/front/login?mode=register&ref=${member.username}`;
  const [copied, setCopied] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
      notify("Davet bağlantısı kopyalandı.");
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      notify("Kopyalanamadı, bağlantıyı elle kopyalayın.");
    }
  }

  return (
    <div className="max-w-lg space-y-4">
      <h2 className="text-[15px] font-bold text-[#e8b84b]">Arkadaşını Davet Et</h2>
      <p className="text-[13px] text-[#9db4d4]">
        Arkadaşınız sizin bağlantınızla kayıt olup yatırım yaptığında referans ödülünüz
        otomatik olarak hesabınıza tanımlanır.
      </p>
      <div className="flex gap-2">
        <input
          readOnly
          value={link}
          aria-label="Davet bağlantısı"
          className="h-11 flex-1 rounded-lg border border-[#1c3a5e] bg-[#0a1a30] px-3.5 text-[13px] text-[#9db4d4] outline-none"
        />
        <button
          type="button"
          onClick={() => void copy()}
          className="flex h-11 shrink-0 items-center gap-1.5 rounded-lg bg-[#e8b84b] px-4 text-[13px] font-bold text-[#061224] transition-colors hover:bg-[#f2c966]"
        >
          {copied ? <CheckCircle2 className="size-4" /> : <Copy className="size-4" />} Kopyala
        </button>
      </div>
      <div className="rounded-xl border border-[#1c3a5e] bg-[#0a1a30] p-4 text-[13px] text-[#7e97bd]">
        <p className="mb-2 font-bold text-white">Nasıl çalışır?</p>
        <ol className="list-inside list-decimal space-y-1">
          <li>Bağlantını kopyala ve arkadaşına gönder.</li>
          <li>Arkadaşın bağlantı üzerinden üye olur.</li>
          <li>İlk yatırımında ödülün otomatik hesabına geçer.</li>
        </ol>
      </div>
    </div>
  );
}

/* ── KYC ──────────────────────────────────────────────────────────── */

interface KycDocItem {
  id: string;
  doc_type: string;
  file_path: string;
  status: string;
  reject_reason: string | null;
  created_at: string;
  url: string;
}

const KYC_DOC_STATUS: Record<string, { label: string; cls: string }> = {
  pending: { label: "İncelemede", cls: "text-[#e8b84b]" },
  approved: { label: "Onaylandı", cls: "text-[#4ade80]" },
  rejected: { label: "Reddedildi", cls: "text-[#f87171]" },
};

/**
 * Görseli tarayıcıda 1600px / JPEG %85'e sıkıştırır.
 * Sunucuya küçük dosya gider (Vercel istek gövdesi sınırı 4.5 MB).
 * Çözülemeyen formatlarda (ör. desteklenmeyen HEIC) dosya olduğu gibi
 * kalır; yön (EXIF) createImageBitmap ile gömülür.
 */
async function compressForUpload(file: File): Promise<File> {
  try {
    let bmp: ImageBitmap;
    try {
      bmp = await createImageBitmap(file, {
        imageOrientation: "from-image",
      } as unknown as ImageBitmapOptions);
    } catch {
      bmp = await createImageBitmap(file);
    }
    const scale = Math.min(1, 1600 / Math.max(bmp.width, bmp.height));
    const w = Math.max(1, Math.round(bmp.width * scale));
    const h = Math.max(1, Math.round(bmp.height * scale));
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      bmp.close();
      return file;
    }
    ctx.drawImage(bmp, 0, 0, w, h);
    bmp.close();
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, "image/jpeg", 0.85),
    );
    if (!blob || blob.size === 0 || blob.size >= file.size) return file;
    const base = file.name.replace(/\.[^.]+$/, "") || "kyc";
    return new File([blob], `${base}.jpg`, {
      type: "image/jpeg",
      lastModified: Date.now(),
    });
  } catch {
    return file;
  }
}

function KycTab({ notify, onRefresh }: { notify: (m: string) => void; onRefresh: () => void }) {
  const [front, setFront] = useState<File | null>(null);
  const [back, setBack] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [docs, setDocs] = useState<KycDocItem[]>([]);
  const frontRef = useRef<HTMLInputElement>(null);
  const backRef = useRef<HTMLInputElement>(null);

  // Seçim sınırı sıkıştırma öncesi ham dosyadır; gönderim sınırı (4 MB)
  // Vercel istek gövdesi sınırının (4.5 MB) altında tutulmalıdır.
  const MAX_PICK = 20 * 1024 * 1024; // 20 MB (ham dosya)
  const MAX_UPLOAD = 4 * 1024 * 1024; // 4 MB (sıkıştırılmış — tek ve toplam)

  /** Gönderilen belgeleri yükle (form altındaki önizleme listesi). */
  const loadDocs = useCallback(async () => {
    try {
      const res = await fetch("/api/member/kyc");
      if (!res.ok) return;
      const data = (await res.json()) as { docs?: KycDocItem[] };
      setDocs(data.docs ?? []);
    } catch {
      // liste zorunlu değil — sessiz geç
    }
  }, []);

  useEffect(() => {
    void loadDocs();
  }, [loadDocs]);

  function pick(which: "front" | "back", file: File | null) {
    if (!file) return;
    if (!file.type.startsWith("image/")) return notify("Yalnızca görsel dosyası yükleyin.");
    if (file.size > MAX_PICK) return notify("Dosya en fazla 20 MB olabilir.");
    if (which === "front") setFront(file);
    else setBack(file);
  }

  async function submit() {
    if (!front || !back) return notify("Kimlik ön ve arka yüzünü yükleyin.");
    setBusy(true);
    try {
      // Görselleri göndermeden önce sıkıştır (platform gövde sınırı 4.5 MB).
      const [cf, cb] = await Promise.all([
        compressForUpload(front),
        compressForUpload(back),
      ]);
      if (cf.size > MAX_UPLOAD || cb.size > MAX_UPLOAD) {
        return notify("Her dosya en fazla 4 MB olabilir — daha küçük bir fotoğraf deneyin.");
      }
      if (cf.size + cb.size > MAX_UPLOAD) {
        return notify("Toplam dosya boyutu en fazla 4 MB olabilir — daha küçük görseller deneyin.");
      }
      const fd = new FormData();
      fd.append("front", cf);
      fd.append("back", cb);
      const res = await fetch("/api/member/kyc", { method: "POST", body: fd });
      if (res.status === 413) {
        return notify("Dosyalar çok büyük — daha küçük bir fotoğraf deneyin.");
      }
      const data = await res.json();
      notify(res.ok ? data.message ?? "Belgeleriniz incelemeye alındı." : data.error);
      if (res.ok) {
        setFront(null);
        setBack(null);
        if (frontRef.current) frontRef.current.value = "";
        if (backRef.current) backRef.current.value = "";
        void loadDocs();
        onRefresh();
      }
    } catch {
      notify("Bağlantı hatası, tekrar deneyin.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="max-w-lg space-y-4">
      <h2 className="flex items-center gap-2 text-[15px] font-bold text-[#e8b84b]">
        <ShieldCheck className="size-4" /> KYC Kimlik Doğrulama
      </h2>
      <p className="text-[13px] text-[#9db4d4]">
        Para çekme işlemlerini açabilmek için kimliğinizin ön ve arka yüzünü yükleyin.
        Belgeleriniz yalnızca doğrulama amacıyla saklanır.
      </p>

      <div className="grid gap-3 sm:grid-cols-2">
        <FileDrop
          id="kyc-front"
          label="Kimlik Ön Yüz"
          file={front}
          inputRef={frontRef}
          onPick={(f) => pick("front", f)}
        />
        <FileDrop
          id="kyc-back"
          label="Kimlik Arka Yüz"
          file={back}
          inputRef={backRef}
          onPick={(f) => pick("back", f)}
        />
      </div>

      <button
        type="button"
        onClick={() => void submit()}
        disabled={busy || !front || !back}
        className="flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-[#4ade80] text-sm font-bold text-[#061224] transition-colors hover:bg-[#6ee7a0] disabled:opacity-50"
      >
        {busy && <Loader2 className="size-4 animate-spin" />} Doğrulamayı Gönder
      </button>

      <p className="text-[12px] text-[#7e97bd]">
        Kabul edilen formatlar: JPG, PNG, WEBP, HEIC · Görseller gönderilmeden önce
        otomatik sıkıştırılır (toplam en fazla 4 MB).
      </p>

      {docs.length > 0 && (
        <div className="space-y-2 border-t border-[#1c3a5e] pt-4">
          <h3 className="text-[13px] font-semibold text-[#9db4d4]">Gönderilen belgeler</h3>
          <div className="grid gap-3 sm:grid-cols-2">
            {docs.map((d) => {
              const st = KYC_DOC_STATUS[d.status] ?? { label: d.status, cls: "text-[#9db4d4]" };
              return (
                <div key={d.id} className="rounded-lg border border-[#1c3a5e] bg-[#0a1a30] p-2">
                  <KycImage
                    path={d.file_path}
                    endpoint="/api/member/kyc/image"
                    className="h-32 w-full rounded object-contain"
                  />
                  <div className="mt-1.5 flex items-center justify-between gap-2">
                    <span className="text-[12px] text-[#9db4d4]">{d.doc_type}</span>
                    <span className={`text-[11.5px] font-semibold ${st.cls}`}>{st.label}</span>
                  </div>
                  {d.status === "rejected" && d.reject_reason && (
                    <p className="mt-1 text-[11.5px] text-[#f87171]">{d.reject_reason}</p>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

function FileDrop({
  id,
  label,
  file,
  inputRef,
  onPick,
}: {
  id: string;
  label: string;
  file: File | null;
  inputRef: React.RefObject<HTMLInputElement | null>;
  onPick: (f: File | null) => void;
}) {
  const [preview, setPreview] = useState<string | null>(null);

  /* Seçilen görselin önizlemesini üret, değişiminde serbest bırak. */
  useEffect(() => {
    if (!file) {
      setPreview(null);
      return;
    }
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  return (
    <div>
      <label className={labelCls} htmlFor={id}>{label}</label>
      <label
        htmlFor={id}
        className="flex h-32 cursor-pointer flex-col items-center justify-center gap-1.5 overflow-hidden rounded-lg border-2 border-dashed border-[#1c3a5e] bg-[#0a1a30] px-3 text-center transition-colors hover:border-[#33e0f2]"
      >
        {preview ? (
          <>
            {/* eslint-disable-next-line @next/next/no-img-element -- yerel object URL önizleme */}
            <img src={preview} alt={label} className="h-20 w-full object-contain" />
            <span className="w-full truncate text-[11.5px] text-[#4ade80]">
              {file?.name} · {file ? (file.size / 1024).toFixed(0) : 0} KB
            </span>
          </>
        ) : (
          <>
            <IdCard className="size-6 text-[#5f7ba3]" />
            <span className="text-[12.5px] text-[#9db4d4]">
              {file ? file.name : "Görsel seçmek için tıklayın"}
            </span>
            {file && <span className="text-[11px] text-[#4ade80]">{(file.size / 1024).toFixed(0)} KB</span>}
          </>
        )}
      </label>
      <input
        id={id}
        ref={inputRef}
        type="file"
        accept="image/*"
        className="sr-only"
        onChange={(e) => onPick(e.target.files?.[0] ?? null)}
      />
    </div>
  );
}
