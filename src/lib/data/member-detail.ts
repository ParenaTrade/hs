import { createServiceClient } from "@/lib/supabase";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Member, KycDocument } from "@/lib/types";

/**
 * Üye detay sayfası (/users/:id) veri katmanı.
 * 13 sekmenin verisi tek çağrıda döner. Supabase yapılandırılmamışsa demo.
 * DİKKAT: Date.now()/new Date() yalnızca modül başında çalışır.
 */

export interface DetailMember extends Member {
  birth_date: string | null;
  address: string | null;
  register_ip: string | null;
  last_ip: string | null;
  fingerprint: string | null;
  nexus_code: string;
  currency: string;
  tron_wallet: string | null;
  tron_checked_at: string | null;
  vip_name: string;
  vip_progress: string;
  affiliate_source: string | null;
  referrer: string | null;
  email_verified: boolean;
}

export interface MemberDetailResult {
  member: DetailMember;
  trialBonus: {
    status: "none" | "claimed";
    defined: number;
    balance: number;
    claimed_at: string | null;
  };
  extraBonusLogs: {
    id: string;
    created_at: string;
    amount: number;
    balance_before: number;
    balance_after: number;
    by: string;
    note: string;
  }[];
  financial: {
    deposit: number;
    withdrawal: number;
    bonus: number;
    correctionPlus: number;
    correctionMinus: number;
    turnover: number;
    gameWin: number;
    net: number;
  };
  stats: {
    deposit: number;
    turnover: number;
    win: number;
    netPlayer: number;
    bonus: number;
    sportBets: number;
    casinoRounds: number;
  };
  restrictions: { key: string; label: string; hint: string; enabled: boolean }[];
  tags: string[];
  // Kasa sekmesi
  kasa: {
    approvedDeposit: number;
    approvedWithdrawal: number;
    net: number;
    grantedBonus: number;
    pendingWithdrawal: number;
    rejectedWithdrawal: number;
    pendingDeposit: number;
    rejectedDeposit: number;
    correctionPlus: number;
    correctionMinus: number;
    casino: { bets: number; stake: number; win: number; winners: number; biggest: number; ggr: number };
    sports: { bets: number; stake: number; win: number; winners: number; biggest: number; ggr: number };
    games: {
      id: string;
      game: string;
      provider: string;
      round: number;
      stake: number;
      win: number;
      net: number;
      last_played: string;
    }[];
    movements: {
      id: string;
      created_at: string;
      kind: string;
      status: string;
      method: string;
      amount: number;
      balance_after: number;
      note: string;
    }[];
  };
  transactions: TransactionRow[];
  sportsBets: BetRow[];
  casinoBets: CasinoRow[];
  turnover: {
    sinceDeposit: string | null;
    weekly: { week: string; bets: number; turnover: number; win: number }[];
    providers: { provider: string; rounds: number; stake: number; ggr: number }[];
  };
  bonusGrants: {
    id: string;
    promo: string;
    type: string;
    status: string;
    amount: number;
    source: string;
    turnover: string;
    withdraw_limit: string;
    created_at: string;
  }[];
  referral: {
    rate: number;
    totalReferrals: number;
    depositingReferrals: number;
    totalDeposit: number;
    totalCommission: number;
    code: string;
    url: string;
    withdrawable: number;
    members: {
      id: string;
      username: string;
      name: string;
      created_at: string;
      deposit: number;
      commission: number;
      status: string;
      period: string;
    }[];
    periods: { period: string; deposit: number; status: string; date: string }[];
  };
  kycDocs: (KycDocument & { username: string })[];
  logins: {
    id: string;
    created_at: string;
    event: string;
    ip: string;
    fingerprint: string;
    browser: string;
    note: string;
  }[];
  twoFaEnabled: boolean;
  devices: {
    id: string;
    device: string;
    ip_country: string;
    last_seen: string;
    first_seen: string;
  }[];
}

export interface TransactionRow {
  id: string;
  created_at: string;
  kind: string;
  asset: string;
  status: string;
  amount: number;
  try_amount: number | null;
  balance_after: number;
  note: string;
}

export interface BetRow {
  id: string;
  created_at: string;
  coupon: string;
  type: string;
  status: string;
  stake: number;
  odds: number;
  payout: number;
}

export interface CasinoRow {
  id: string;
  created_at: string;
  kind: string;
  provider: string;
  game: string;
  stake: number;
  win: number;
  net: number;
  balance: number;
  round: number;
}

// ── Demo veri (modül başında üretilir) ────────────────────────────────

const NOW = Date.now();
const iso = (daysAgo: number, hour = 12, min = 0) =>
  new Date(NOW - daysAgo * 86400000).toISOString().slice(0, 10) +
  `T${String(hour).padStart(2, "0")}:${String(min).padStart(2, "0")}:00`;

function seeded(seed: number) {
  let s = seed;
  return () => {
    s = (s * 9301 + 49297) % 233280;
    return s / 233280;
  };
}

const DEMO_MEMBER: DetailMember = {
  id: "6b15b332c7cda859416d71e7",
  username: "akin35",
  email: "akinderin@gmail.com",
  phone: "5468651810",
  tckn: "10138882416",
  first_name: "Akın",
  last_name: "derin",
  status: "active",
  verification: "unverified",
  balance: 1240.5,
  vip_code: "BRONZ",
  tags: ["Yeni Üye"],
  restrictions: {},
  is_online: false,
  last_login_at: null,
  created_at: iso(1, 23, 10),
  updated_at: iso(1, 23, 10),
  birth_date: "1980-05-10",
  address: "Hayrabolu cd no1",
  register_ip: null,
  last_ip: null,
  fingerprint: null,
  nexus_code: "vb_6b15b332c7cda859416d71e7",
  currency: "TRY",
  tron_wallet: "TEE4BWMmjEXwnUwbMgq8X6uLJBsadRX72B",
  tron_checked_at: iso(1, 23, 10),
  vip_name: "Bronz",
  vip_progress: "Gümüş için ₺10.000,00 daha",
  affiliate_source: null,
  referrer: null,
  email_verified: true,
};

const rnd = seeded(4711);

const DEMO_TRANSACTIONS: TransactionRow[] = Array.from({ length: 23 }, (_, i) => {
  const kinds = ["Yatırım", "Çekim", "Düzeltme", "Bonus"];
  const statuses = ["Onaylandı", "Beklemede", "Reddedildi"];
  const kind = kinds[Math.floor(rnd() * kinds.length)];
  const status = kind === "Yatırım" ? (rnd() > 0.25 ? "Onaylandı" : "Reddedildi") : statuses[Math.floor(rnd() * 3)];
  const amount = Math.round((rnd() * 4800 + 45) * 100) / 100;
  return {
    id: `tx-${1000 + i}`,
    created_at: iso(Math.floor(rnd() * 26), Math.floor(rnd() * 23), Math.floor(rnd() * 59)),
    kind,
    asset: rnd() > 0.7 ? "USDT" : "TRY",
    status,
    amount,
    try_amount: amount,
    balance_after: Math.round(rnd() * 3000 * 100) / 100,
    note: status === "Reddedildi" ? "Limit dışı" : "",
  };
}).sort((a, b) => (a.created_at < b.created_at ? 1 : -1));

const DEMO_SPORTS_BETS: BetRow[] = Array.from({ length: 14 }, (_, i) => {
  const statuses = ["Kazandı", "Kaybetti", "Beklemede", "İptal"];
  const stake = Math.round((rnd() * 900 + 40) * 100) / 100;
  const won = statuses[Math.floor(rnd() * 3)] === "Kazandı";
  const odds = Math.round((rnd() * 6 + 1.2) * 100) / 100;
  return {
    id: `sb-${2000 + i}`,
    created_at: iso(Math.floor(rnd() * 20), Math.floor(rnd() * 23), Math.floor(rnd() * 59)),
    coupon: `KP-${Math.floor(rnd() * 900000 + 100000)}`,
    type: rnd() > 0.4 ? "Kombine" : "Tekli",
    status: statuses[Math.floor(rnd() * 4)],
    stake,
    odds,
    payout: won ? Math.round(stake * odds * 100) / 100 : 0,
  };
}).sort((a, b) => (a.created_at < b.created_at ? 1 : -1));

const CASINO_GAMES = [
  ["Sweet Bonanza", "PRAGMATIC"], ["Gates of Olympus", "PRAGMATIC"],
  ["Big Bass Bonanza", "PRAGMATIC"], ["Starlight Princess", "PRAGMATIC"],
  ["Book of Dead", "PLAYNGO"], ["Fire Joker", "PLAYNGO"],
  ["Fruity Time", "EGT"], ["Shining Crown", "EGT"],
];

const DEMO_CASINO_BETS: CasinoRow[] = Array.from({ length: 18 }, (_, i) => {
  const g = CASINO_GAMES[Math.floor(rnd() * CASINO_GAMES.length)];
  const stake = Math.round((rnd() * 350 + 5) * 100) / 100;
  const win = rnd() > 0.62 ? Math.round(stake * (rnd() * 12 + 1) * 100) / 100 : 0;
  return {
    id: `cb-${3000 + i}`,
    created_at: iso(Math.floor(rnd() * 18), Math.floor(rnd() * 23), Math.floor(rnd() * 59)),
    kind: rnd() > 0.85 ? "Bonus" : "Slot",
    provider: g[1],
    game: g[0],
    stake,
    win,
    net: Math.round((stake - win) * 100) / 100,
    balance: Math.round(rnd() * 2500 * 100) / 100,
    round: Math.floor(rnd() * 9000 + 100),
  };
}).sort((a, b) => (a.created_at < b.created_at ? 1 : -1));

const DEMO_KYC: (KycDocument & { username: string })[] = [
  { id: "kyc-d1", member_id: DEMO_MEMBER.id, username: "akin35", doc_type: "Kimlik Ön", file_path: "kyc/416717-front.jpg", status: "pending", reject_reason: null, reviewed_at: null, created_at: iso(1, 23, 40) },
  { id: "kyc-d2", member_id: DEMO_MEMBER.id, username: "akin35", doc_type: "Selfie", file_path: "kyc/416717-selfie.jpg", status: "approved", reject_reason: null, reviewed_at: iso(0, 10, 5), created_at: iso(1, 23, 42) },
];

const DEMO_LOGINS = Array.from({ length: 9 }, (_, i) => ({
  id: `lg-${i}`,
  created_at: iso(Math.floor(rnd() * 14), Math.floor(rnd() * 23), Math.floor(rnd() * 59)),
  event: ["Giriş başarılı", "Giriş başarısız", "Şifre değişikliği", "Çıkış"][Math.floor(rnd() * 4)],
  ip: `185.${Math.floor(rnd() * 250)}.${Math.floor(rnd() * 250)}.${Math.floor(rnd() * 250)}`,
  fingerprint: `fp_${Math.floor(rnd() * 1e12).toString(16)}`,
  browser: ["Chrome · Windows", "Safari · iOS", "Firefox · Android", "Edge · macOS"][Math.floor(rnd() * 4)],
  note: "",
})).sort((a, b) => (a.created_at < b.created_at ? 1 : -1));

const DEMO_DEVICES = [
  { id: "dv-1", device: "Chrome · Windows", ip_country: "185.44.12.7 · Türkiye", last_seen: iso(0, 14, 22), first_seen: iso(12, 9, 0) },
  { id: "dv-2", device: "Safari · iPhone", ip_country: "88.245.33.101 · Türkiye", last_seen: iso(2, 21, 15), first_seen: iso(30, 18, 40) },
];

// ── Supabase yardımcıları ─────────────────────────────────────────────

/** txn_type (enum) → sayfadaki Türkçe etiket. */
const TXN_KIND_LABELS: Record<string, string> = {
  deposit: "Yatırım",
  withdrawal: "Çekim",
  balance_correction: "Düzeltme",
  bonus_grant: "Bonus",
  bet_settlement: "Bahis Settlement",
};

/** txn_status (enum) → sayfadaki Türkçe etiket. */
const TXN_STATUS_LABELS: Record<string, string> = {
  pending: "Beklemede",
  approved: "Onaylandı",
  rejected: "Reddedildi",
};

/** bet_status (enum) → sayfadaki Türkçe etiket. */
const BET_STATUS_LABELS: Record<string, string> = {
  pending: "Beklemede",
  won: "Kazandı",
  lost: "Kaybetti",
  cashout: "Kazandı",
  cancelled: "İptal",
};

/** bonus_grants.status → sayfadaki Türkçe etiket. */
const GRANT_STATUS_LABELS: Record<string, string> = {
  active: "Aktif",
  completed: "Tamamlandı",
  forfeited: "İptal",
};

/** bonus_grants.source → sayfadaki Türkçe etiket. */
const SOURCE_LABELS: Record<string, string> = {
  promotion: "Promosyon",
  code: "Kod",
  trial: "Deneme",
  manual: "Manuel",
};

/** referral_status (enum) → sayfadaki Türkçe etiket. */
const REFERRAL_STATUS_LABELS: Record<string, string> = {
  requested: "Hesaplanıyor",
  paid: "Ödendi",
  reset: "İptal",
};

const num = (v: unknown): number => Number(v ?? 0);

const round2 = (n: number) => Math.round(n * 100) / 100;

const str = (v: unknown, fallback = ""): string =>
  v === null || v === undefined ? fallback : String(v);

const label = (map: Record<string, string>, key: unknown): string =>
  map[String(key ?? "")] ?? String(key ?? "");

/** ISO tarih → "gg.aa.yyyy" (dönem listesi görünümü). */
const trDate = (isoDate: string): string => {
  const t = Date.parse(isoDate);
  if (!Number.isFinite(t)) return "—";
  const d = new Date(t);
  return `${String(d.getDate()).padStart(2, "0")}.${String(d.getMonth() + 1).padStart(2, "0")}.${d.getFullYear()}`;
};

type GrantRow = Record<string, unknown> & {
  promotions?: {
    name?: string;
    casino_turnover?: string | null;
    sports_turnover?: string | null;
    max_bonus?: number | null;
  } | null;
  bonus_codes?: { name?: string } | null;
};

/**
 * Supabase'den üye detayını üretir.
 * Üye bulunamazsa null döner (çağıran demo veriye düşer).
 * Hata fırlatılırsa çağıran demo veriye düşer.
 */
async function loadFromDb(
  db: SupabaseClient,
  id: string,
): Promise<MemberDetailResult | null> {
  const memRes = await db.from("members").select("*").eq("id", id).maybeSingle();
  if (memRes.error) throw memRes.error;
  const m = memRes.data as Record<string, unknown> | null;
  if (!m) return null;

  const memberId = String(m.id);
  const vipCode = m.vip_code == null ? null : String(m.vip_code);
  const referrerId = m.referral_of == null ? null : String(m.referral_of);

  const [
    txRes,
    sportsRes,
    casinoRes,
    kycRes,
    loginRes,
    devRes,
    grantRes,
    claimRes,
    referredRes,
    vipRes,
    referrerRes,
  ] = await Promise.all([
    db
      .from("transactions")
      .select("*")
      .eq("member_id", memberId)
      .order("created_at", { ascending: false })
      .limit(500),
    db
      .from("bets")
      .select("*")
      .eq("member_id", memberId)
      .eq("kind", "sports")
      .order("created_at", { ascending: false })
      .limit(500),
    db
      .from("bets")
      .select("*")
      .eq("member_id", memberId)
      .eq("kind", "casino")
      .order("created_at", { ascending: false })
      .limit(500),
    db
      .from("kyc_documents")
      .select("*")
      .eq("member_id", memberId)
      .order("created_at", { ascending: false }),
    db
      .from("member_logins")
      .select("*")
      .eq("member_id", memberId)
      .order("created_at", { ascending: false })
      .limit(100),
    db
      .from("member_devices")
      .select("*")
      .eq("member_id", memberId)
      .order("last_seen_at", { ascending: false }),
    db
      .from("bonus_grants")
      .select("*, promotions(name, casino_turnover, sports_turnover, max_bonus), bonus_codes(name)")
      .eq("member_id", memberId)
      .order("granted_at", { ascending: false })
      .limit(100),
    db
      .from("referral_claims")
      .select("*")
      .eq("member_id", memberId)
      .order("requested_at", { ascending: false }),
    db
      .from("members")
      .select("id, username, first_name, last_name, created_at, status")
      .eq("referral_of", memberId)
      .order("created_at", { ascending: false })
      .limit(500),
    vipCode
      ? db.from("vip_levels").select("name_tr").eq("code", vipCode).maybeSingle()
      : Promise.resolve({ data: null, error: null }),
    referrerId
      ? db.from("members").select("username").eq("id", referrerId).maybeSingle()
      : Promise.resolve({ data: null, error: null }),
  ]);

  for (const res of [
    txRes,
    sportsRes,
    casinoRes,
    kycRes,
    loginRes,
    devRes,
    grantRes,
    claimRes,
    referredRes,
    vipRes,
    referrerRes,
  ]) {
    if (res.error) throw res.error;
  }

  const txns = (txRes.data ?? []) as Array<Record<string, unknown>>;
  const sports = (sportsRes.data ?? []) as Array<Record<string, unknown>>;
  const casino = (casinoRes.data ?? []) as Array<Record<string, unknown>>;
  const kycDocs = (kycRes.data ?? []) as Array<Record<string, unknown>>;
  const logins = (loginRes.data ?? []) as Array<Record<string, unknown>>;
  const devices = (devRes.data ?? []) as Array<Record<string, unknown>>;
  const grants = (grantRes.data ?? []) as GrantRow[];
  const claims = (claimRes.data ?? []) as Array<Record<string, unknown>>;
  const referred = (referredRes.data ?? []) as Array<Record<string, unknown>>;

  const vipData = vipRes.data as { name_tr?: string } | null;
  const vipName = vipData ? str(vipData.name_tr) : "";
  const referrerData = referrerRes.data as { username?: string } | null;
  const referrerName = referrerData ? str(referrerData.username) : "";

  // ── Üye kartı ────────────────────────────────────────────────────────
  const device0 = devices[0];
  const member: DetailMember = {
    id: memberId,
    username: str(m.username),
    email: m.email == null ? null : str(m.email),
    phone: m.phone == null ? null : str(m.phone),
    tckn: m.tckn == null ? null : str(m.tckn),
    first_name: m.first_name == null ? null : str(m.first_name),
    last_name: m.last_name == null ? null : str(m.last_name),
    status: str(m.status, "active") as Member["status"],
    verification: str(m.verification, "unverified") as Member["verification"],
    balance: num(m.balance),
    vip_code: vipCode,
    tags: Array.isArray(m.tags) ? (m.tags as string[]) : [],
    restrictions: (m.restrictions ?? {}) as Record<string, boolean>,
    is_online: Boolean(m.is_online),
    last_login_at: m.last_login_at == null ? null : str(m.last_login_at),
    created_at: str(m.created_at),
    updated_at: str(m.updated_at),
    birth_date: null, // members tablosunda doğum tarihi kolonu yok
    address: null,
    register_ip: device0 && device0.ip != null ? str(device0.ip) : null,
    last_ip: device0 && device0.ip != null ? str(device0.ip) : null,
    fingerprint: device0 && device0.fingerprint != null ? str(device0.fingerprint) : null,
    nexus_code: `vb_${memberId}`,
    currency: "TRY",
    tron_wallet: null, // tron_wallet tablosu şemada yok
    tron_checked_at: null,
    vip_name: vipName || vipCode || "",
    vip_progress: "", // eşik hesaplaması için yeterli veri şemada yok
    affiliate_source: null,
    referrer: referrerName || null,
    email_verified: str(m.verification) === "verified",
  };

  // ── Finansal özet ────────────────────────────────────────────────────
  const txnAmount = (t: Record<string, unknown>): number => num(t.try_amount) || num(t.amount);
  const sumTxn = (rows: Array<Record<string, unknown>>) =>
    rows.reduce((s, t) => s + txnAmount(t), 0);

  const depositTotal = sumTxn(
    txns.filter((t) => t.type === "deposit" && t.status === "approved"),
  );
  const withdrawalTotal = sumTxn(
    txns.filter((t) => t.type === "withdrawal" && t.status === "approved"),
  );
  const bonusTotal = sumTxn(txns.filter((t) => t.type === "bonus_grant"));
  const corrections = txns.filter((t) => t.type === "balance_correction");
  const corrPlus = corrections
    .filter((t) => num(t.amount) > 0)
    .reduce((s, t) => s + num(t.amount), 0);
  const corrMinus = Math.abs(
    corrections.filter((t) => num(t.amount) < 0).reduce((s, t) => s + num(t.amount), 0),
  );

  const betStake = (b: Record<string, unknown>) => num(b.stake);
  const betPayout = (b: Record<string, unknown>) => num(b.payout);
  const casinoStake = casino.reduce((s, b) => s + betStake(b), 0);
  const casinoWin = casino.reduce((s, b) => s + betPayout(b), 0);
  const sportsStake = sports.reduce((s, b) => s + betStake(b), 0);
  const sportsWin = sports.reduce((s, b) => s + betPayout(b), 0);

  const pendingBy = (type: string, status: string) =>
    round2(sumTxn(txns.filter((t) => t.type === type && t.status === status)));

  // ── Bonus / deneme ───────────────────────────────────────────────────
  const trial = grants.find((g) => g.source === "trial");
  const trialBonus: MemberDetailResult["trialBonus"] = trial
    ? {
        status: "claimed",
        defined: num(trial.granted_amount),
        balance: num(trial.balance),
        claimed_at: str(trial.granted_at),
      }
    : { status: "none", defined: 0, balance: 0, claimed_at: null };

  const bonusGrants: MemberDetailResult["bonusGrants"] = grants.map((g) => {
    const promo = g.promotions;
    const turnover = [promo?.casino_turnover, promo?.sports_turnover]
      .filter(Boolean)
      .join(" / ");
    return {
      id: str(g.id),
      promo: str(promo?.name) || str(g.bonus_codes?.name) || "—",
      type: label(SOURCE_LABELS, g.source),
      status: label(GRANT_STATUS_LABELS, g.status),
      amount: num(g.granted_amount),
      source: label(SOURCE_LABELS, g.source),
      turnover: turnover || "—",
      withdraw_limit: promo?.max_bonus != null ? String(promo.max_bonus) : "—",
      created_at: str(g.granted_at),
    };
  });

  const grantedBonus = round2(grants.reduce((s, g) => s + num(g.granted_amount), 0));

  // ── Kasa / hareketler ────────────────────────────────────────────────
  const txnRows: TransactionRow[] = txns.map((t) => ({
    id: str(t.id),
    created_at: str(t.created_at),
    kind: label(TXN_KIND_LABELS, t.type),
    asset: str(t.asset, "TRY"),
    status: label(TXN_STATUS_LABELS, t.status),
    amount: num(t.amount),
    try_amount: t.try_amount == null ? null : num(t.try_amount),
    balance_after: 0, // bakiye anlık görüntüsü şemada tutulmuyor
    note: str((t.meta as Record<string, unknown> | null)?.note),
  }));

  const sportRows: BetRow[] = sports.map((b) => ({
    id: str(b.id),
    created_at: str(b.created_at),
    coupon: str(b.round_id, "—"),
    type: str(b.market, "—"),
    status: label(BET_STATUS_LABELS, b.status),
    stake: betStake(b),
    odds: num(b.odds),
    payout: betPayout(b),
  }));

  const casinoRows: CasinoRow[] = casino.map((b) => {
    const stake = betStake(b);
    const win = betPayout(b);
    const round = Number(b.round_id);
    return {
      id: str(b.id),
      created_at: str(b.created_at),
      kind: "Slot", // bets tablosunda bonus tur ayrımı yok
      provider: str(b.provider, "—"),
      game: str(b.game_name, "—"),
      stake,
      win,
      net: round2(stake - win),
      balance: 0, // tur bazlı bakiye şemada tutulmuyor
      round: Number.isFinite(round) ? round : 0,
    };
  });

  const betStats = (rows: Array<Record<string, unknown>>) => ({
    bets: rows.length,
    stake: round2(rows.reduce((s, b) => s + betStake(b), 0)),
    win: round2(rows.reduce((s, b) => s + betPayout(b), 0)),
    winners: rows.filter((b) => betPayout(b) > 0).length,
    biggest: round2(Math.max(0, ...rows.map((b) => betPayout(b)))),
    ggr: round2(rows.reduce((s, b) => s + betStake(b) - betPayout(b), 0)),
  });

  // ── Haftalık çevrim + sağlayıcı kırılımı ─────────────────────────────
  const allBets = [...casino, ...sports];
  const weekly = Array.from({ length: 8 }, (_, i) => {
    const start = 7 * (7 - i);
    const from = NOW - start * 86400000;
    const to = NOW - (start - 6) * 86400000 + 86399999;
    const inWeek = allBets.filter((b) => {
      const t = Date.parse(str(b.created_at));
      return Number.isFinite(t) && t >= from && t <= to;
    });
    const fmt = (ms: number) => {
      const d = new Date(ms);
      return `${String(d.getDate()).padStart(2, "0")}.${String(d.getMonth() + 1).padStart(2, "0")}`;
    };
    return {
      week: `${fmt(from)} – ${fmt(to)}`,
      bets: inWeek.length,
      turnover: round2(inWeek.reduce((s, b) => s + betStake(b), 0)),
      win: round2(inWeek.reduce((s, b) => s + betPayout(b), 0)),
    };
  });

  const provMap = new Map<string, { rounds: number; stake: number; ggr: number }>();
  for (const b of casino) {
    const key = str(b.provider, "—");
    const cur = provMap.get(key) ?? { rounds: 0, stake: 0, ggr: 0 };
    cur.rounds += 1;
    cur.stake += betStake(b);
    cur.ggr += betStake(b) - betPayout(b);
    provMap.set(key, cur);
  }
  const providers = [...provMap.entries()]
    .map(([provider, v]) => ({
      provider,
      rounds: v.rounds,
      stake: round2(v.stake),
      ggr: round2(v.ggr),
    }))
    .sort((a, b) => b.stake - a.stake);

  // ── Referans / ortaklık ──────────────────────────────────────────────
  const referredIds = referred.map((r) => str(r.id));
  const depositByMember = new Map<string, number>();
  if (referredIds.length > 0) {
    const depRes = await db
      .from("transactions")
      .select("member_id, try_amount, amount")
      .in("member_id", referredIds)
      .eq("type", "deposit")
      .eq("status", "approved");
    if (depRes.error) throw depRes.error;
    for (const d of (depRes.data ?? []) as Array<Record<string, unknown>>) {
      const key = str(d.member_id);
      if (!key) continue;
      const amt = num(d.try_amount) || num(d.amount);
      depositByMember.set(key, (depositByMember.get(key) ?? 0) + amt);
    }
  }

  const referralMembers: MemberDetailResult["referral"]["members"] = referred.map((r) => {
    const rid = str(r.id);
    const nameText = `${str(r.first_name)} ${str(r.last_name)}`.trim() || str(r.username, "—");
    return {
      id: rid,
      username: str(r.username, "—"),
      name: nameText,
      created_at: str(r.created_at),
      deposit: round2(depositByMember.get(rid) ?? 0),
      commission: 0, // üye başına komisyon şemada tutulmuyor
      status: str(r.status) === "active" ? "Aktif" : "Pasif",
      period: "—",
    };
  });

  const periodMap = new Map<string, { deposit: number; status: string; date: string }>();
  for (const c of claims) {
    const key = str(c.period);
    const cur = periodMap.get(key) ?? { deposit: 0, status: "Hesaplanıyor", date: "" };
    cur.deposit += num(c.amount);
    cur.status = label(REFERRAL_STATUS_LABELS, c.status);
    const at = str(c.paid_at) || str(c.requested_at);
    if (at > cur.date) cur.date = at;
    periodMap.set(key, cur);
  }
  const referralPeriods = [...periodMap.entries()].map(([period, v]) => ({
    period,
    deposit: round2(v.deposit),
    status: v.status,
    date: trDate(v.date),
  }));

  const totalCommission = round2(claims.reduce((s, c) => s + num(c.amount), 0));
  const totalDeposit = round2([...depositByMember.values()].reduce((s, v) => s + v, 0));

  // ── KYC / giriş / cihazlar ───────────────────────────────────────────
  const kycRows: MemberDetailResult["kycDocs"] = kycDocs.map((d) => ({
    id: str(d.id),
    member_id: memberId,
    username: str(m.username),
    doc_type: str(d.doc_type),
    file_path: str(d.file_path),
    status: str(d.status, "pending") as KycDocument["status"],
    reject_reason: d.reject_reason == null ? null : str(d.reject_reason),
    reviewed_at: d.reviewed_at == null ? null : str(d.reviewed_at),
    created_at: str(d.created_at),
  }));

  const loginRows = logins.map((l) => ({
    id: str(l.id),
    created_at: str(l.created_at),
    event: l.success ? "Giriş başarılı" : "Giriş başarısız",
    ip: str(l.ip, "—"),
    fingerprint: str(l.fingerprint, "—"),
    browser: "—", // member_logins tablosunda kullanıcı aracısı yok
    note: "",
  }));

  const deviceRows = devices.map((d) => ({
    id: str(d.id),
    device: str(d.user_agent, "—"),
    ip_country: str(d.ip, "—"),
    last_seen: str(d.last_seen_at),
    first_seen: str(d.last_seen_at), // ilk görülme zamanı şemada tutulmuyor
  }));

  const restrictionsRaw = (m.restrictions ?? {}) as Record<string, boolean>;
  const restrictions = [
    { key: "casino_slot", label: "Casino (Slot / MN)", hint: "Slot ve mini oyun bahisleri engellenir" },
    { key: "live_casino", label: "Canlı Casino", hint: "Live casino bahisleri engellenir" },
    { key: "sports", label: "Spor Bahisi", hint: "Spor bahisleri engellenir" },
    { key: "deposit", label: "Yatırım", hint: "Otomatik yatırım kredilendirme engellenir" },
    { key: "withdrawal", label: "Çekim", hint: "Yeni çekim talebi oluşturulamaz" },
    { key: "bonus", label: "Bonus", hint: "Üye kendi başına bonus alamaz (operatör tanımı hariç)" },
  ].map((d) => ({ ...d, enabled: Boolean(restrictionsRaw[d.key]) }));

  return {
    member,
    trialBonus,
    extraBonusLogs: [], // bakiye önce/sonra logları şemada tutulmuyor
    financial: {
      deposit: round2(depositTotal),
      withdrawal: round2(withdrawalTotal),
      bonus: round2(bonusTotal),
      correctionPlus: round2(corrPlus),
      correctionMinus: round2(corrMinus),
      turnover: round2(casinoStake + sportsStake),
      gameWin: round2(casinoWin + sportsWin),
      net: round2(depositTotal - withdrawalTotal),
    },
    stats: {
      deposit: round2(depositTotal),
      turnover: round2(casinoStake + sportsStake),
      win: round2(casinoWin + sportsWin),
      netPlayer: round2(casinoWin + sportsWin - casinoStake - sportsStake),
      bonus: round2(bonusTotal),
      sportBets: sports.length,
      casinoRounds: casino.length,
    },
    restrictions,
    tags: Array.isArray(m.tags) ? (m.tags as string[]) : [],
    kasa: {
      approvedDeposit: round2(depositTotal),
      approvedWithdrawal: round2(withdrawalTotal),
      net: round2(depositTotal - withdrawalTotal),
      grantedBonus,
      pendingWithdrawal: pendingBy("withdrawal", "pending"),
      rejectedWithdrawal: pendingBy("withdrawal", "rejected"),
      pendingDeposit: pendingBy("deposit", "pending"),
      rejectedDeposit: pendingBy("deposit", "rejected"),
      correctionPlus: round2(corrPlus),
      correctionMinus: round2(corrMinus),
      casino: betStats(casino),
      sports: betStats(sports),
      games: casinoRows.slice(0, 8).map((b, i) => ({
        id: `pg-${i}`,
        game: b.game,
        provider: b.provider,
        round: b.round,
        stake: b.stake,
        win: b.win,
        net: b.net,
        last_played: b.created_at,
      })),
      movements: txns.slice(0, 10).map((t) => ({
        id: str(t.id),
        created_at: str(t.created_at),
        kind: label(TXN_KIND_LABELS, t.type),
        status: label(TXN_STATUS_LABELS, t.status),
        method:
          str(t.provider) ||
          (str(t.asset, "TRY") === "USDT" ? "USDT (TRON)" : "Banka Havalesi"),
        amount: num(t.amount),
        balance_after: 0,
        note: str((t.meta as Record<string, unknown> | null)?.note),
      })),
    },
    transactions: txnRows,
    sportsBets: sportRows,
    casinoBets: casinoRows,
    turnover: {
      sinceDeposit: null,
      weekly,
      providers,
    },
    bonusGrants,
    referral: {
      rate: 0, // komisyon oranı şemada tutulmuyor
      totalReferrals: referred.length,
      depositingReferrals: [...depositByMember.values()].filter((v) => v > 0).length,
      totalDeposit,
      totalCommission,
      code: str(m.username),
      url: `https://heraklesbet.com/register?ref=${str(m.username)}`,
      withdrawable: totalCommission,
      members: referralMembers,
      periods: referralPeriods,
    },
    kycDocs: kycRows,
    logins: loginRows,
    twoFaEnabled: m.two_fa_enabled === true, // 0006_member_actions.sql (kolon yoksa false)
    devices: deviceRows,
  };
}

export async function getMemberDetail(id: string): Promise<MemberDetailResult> {
  const db = createServiceClient();

  if (db) {
    try {
      const result = await loadFromDb(db, id);
      if (result) return result;
      // Üye bulunamazsa (geçersiz id) demo veriye düş
    } catch {
      // Supabase hatası → demo veriye düş
    }
  }

  const member: DetailMember = { ...DEMO_MEMBER, id: id || DEMO_MEMBER.id };

  const depositTotal = DEMO_TRANSACTIONS.filter((t) => t.kind === "Yatırım" && t.status === "Onaylandı").reduce((s, t) => s + t.amount, 0);
  const withdrawalTotal = DEMO_TRANSACTIONS.filter((t) => t.kind === "Çekim" && t.status === "Onaylandı").reduce((s, t) => s + t.amount, 0);
  const bonusTotal = DEMO_TRANSACTIONS.filter((t) => t.kind === "Bonus").reduce((s, t) => s + t.amount, 0);
  const corrPlus = DEMO_TRANSACTIONS.filter((t) => t.kind === "Düzeltme" && t.amount > 0).reduce((s, t) => s + t.amount, 0);
  const casinoStake = DEMO_CASINO_BETS.reduce((s, b) => s + b.stake, 0);
  const casinoWin = DEMO_CASINO_BETS.reduce((s, b) => s + b.win, 0);
  const sportsStake = DEMO_SPORTS_BETS.reduce((s, b) => s + b.stake, 0);
  const sportsWin = DEMO_SPORTS_BETS.reduce((s, b) => s + b.payout, 0);

  const weekly = Array.from({ length: 8 }, (_, i) => {
    const start = 7 * (7 - i);
    const d1 = new Date(NOW - start * 86400000);
    const d2 = new Date(NOW - (start - 6) * 86400000);
    const fmt = (d: Date) => `${String(d.getDate()).padStart(2, "0")}.${String(d.getMonth() + 1).padStart(2, "0")}`;
    return {
      week: `${fmt(d1)} – ${fmt(d2)}`,
      bets: i > 5 ? Math.floor(rnd() * 40) : Math.floor(rnd() * 12),
      turnover: Math.round(rnd() * 4200 * 100) / 100,
      win: Math.round(rnd() * 3800 * 100) / 100,
    };
  });

  return {
    member,
    trialBonus: { status: "none", defined: 0, balance: 0, claimed_at: null },
    extraBonusLogs: [],
    financial: {
      deposit: depositTotal,
      withdrawal: withdrawalTotal,
      bonus: bonusTotal,
      correctionPlus: corrPlus,
      correctionMinus: 0,
      turnover: casinoStake + sportsStake,
      gameWin: casinoWin + sportsWin,
      net: Math.round((depositTotal - withdrawalTotal) * 100) / 100,
    },
    stats: {
      deposit: depositTotal,
      turnover: casinoStake + sportsStake,
      win: casinoWin + sportsWin,
      netPlayer: Math.round((casinoWin + sportsWin - casinoStake - sportsStake) * 100) / 100,
      bonus: bonusTotal,
      sportBets: DEMO_SPORTS_BETS.length,
      casinoRounds: DEMO_CASINO_BETS.length,
    },
    restrictions: [
      { key: "casino_slot", label: "Casino (Slot / MN)", hint: "Slot ve mini oyun bahisleri engellenir", enabled: false },
      { key: "live_casino", label: "Canlı Casino", hint: "Live casino bahisleri engellenir", enabled: false },
      { key: "sports", label: "Spor Bahisi", hint: "Spor bahisleri engellenir", enabled: false },
      { key: "deposit", label: "Yatırım", hint: "Otomatik yatırım kredilendirme engellenir", enabled: false },
      { key: "withdrawal", label: "Çekim", hint: "Yeni çekim talebi oluşturulamaz", enabled: false },
      { key: "bonus", label: "Bonus", hint: "Üye kendi başına bonus alamaz (operatör tanımı hariç)", enabled: false },
    ],
    tags: ["Yeni Üye", "Yüksek Risk", "Düşük Risk", "Bonus Kısıtlı"],
    kasa: {
      approvedDeposit: depositTotal,
      approvedWithdrawal: withdrawalTotal,
      net: Math.round((depositTotal - withdrawalTotal) * 100) / 100,
      grantedBonus: bonusTotal,
      pendingWithdrawal: DEMO_TRANSACTIONS.filter((t) => t.kind === "Çekim" && t.status === "Beklemede").reduce((s, t) => s + t.amount, 0),
      rejectedWithdrawal: DEMO_TRANSACTIONS.filter((t) => t.kind === "Çekim" && t.status === "Reddedildi").reduce((s, t) => s + t.amount, 0),
      pendingDeposit: DEMO_TRANSACTIONS.filter((t) => t.kind === "Yatırım" && t.status === "Beklemede").reduce((s, t) => s + t.amount, 0),
      rejectedDeposit: DEMO_TRANSACTIONS.filter((t) => t.kind === "Yatırım" && t.status === "Reddedildi").reduce((s, t) => s + t.amount, 0),
      correctionPlus: corrPlus,
      correctionMinus: 0,
      casino: {
        bets: DEMO_CASINO_BETS.length,
        stake: Math.round(casinoStake * 100) / 100,
        win: Math.round(casinoWin * 100) / 100,
        winners: DEMO_CASINO_BETS.filter((b) => b.win > 0).length,
        biggest: Math.round(Math.max(...DEMO_CASINO_BETS.map((b) => b.win)) * 100) / 100,
        ggr: Math.round((casinoStake - casinoWin) * 100) / 100,
      },
      sports: {
        bets: DEMO_SPORTS_BETS.length,
        stake: Math.round(sportsStake * 100) / 100,
        win: Math.round(sportsWin * 100) / 100,
        winners: DEMO_SPORTS_BETS.filter((b) => b.payout > 0).length,
        biggest: Math.round(Math.max(...DEMO_SPORTS_BETS.map((b) => b.payout)) * 100) / 100,
        ggr: Math.round((sportsStake - sportsWin) * 100) / 100,
      },
      games: DEMO_CASINO_BETS.slice(0, 8).map((b, i) => ({
        id: `pg-${i}`,
        game: b.game,
        provider: b.provider,
        round: b.round,
        stake: b.stake,
        win: b.win,
        net: Math.round((b.stake - b.win) * 100) / 100,
        last_played: b.created_at,
      })),
      movements: DEMO_TRANSACTIONS.slice(0, 10).map((t) => ({
        id: t.id,
        created_at: t.created_at,
        kind: t.kind,
        status: t.status,
        method: t.asset === "USDT" ? "USDT (TRON)" : "Banka Havalesi",
        amount: t.amount,
        balance_after: t.balance_after,
        note: t.note,
      })),
    },
    transactions: DEMO_TRANSACTIONS,
    sportsBets: DEMO_SPORTS_BETS,
    casinoBets: DEMO_CASINO_BETS,
    turnover: {
      sinceDeposit: null,
      weekly,
      providers: [
        { provider: "PRAGMATIC", rounds: 12, stake: Math.round(casinoStake * 0.62 * 100) / 100, ggr: Math.round((casinoStake - casinoWin) * 0.62 * 100) / 100 },
        { provider: "PLAYNGO", rounds: 4, stake: Math.round(casinoStake * 0.26 * 100) / 100, ggr: Math.round((casinoStake - casinoWin) * 0.26 * 100) / 100 },
        { provider: "EGT", rounds: 2, stake: Math.round(casinoStake * 0.12 * 100) / 100, ggr: Math.round((casinoStake - casinoWin) * 0.12 * 100) / 100 },
      ],
    },
    bonusGrants: [
      { id: "bg-1", promo: "HOŞ GELDİN %100", type: "Hoş Geldin", status: "Aktif", amount: 1000, source: "İlk yatırım", turnover: "x35 casino / x10 spor", withdraw_limit: "₺10.000,00", created_at: iso(1, 23, 30) },
      { id: "bg-2", promo: "PERŞEMBE %50", type: "Yatırım", status: "Tamamlandı", amount: 500, source: "Yatırım", turnover: "x12", withdraw_limit: "₺5.000,00", created_at: iso(6, 15, 12) },
    ],
    referral: {
      rate: 5,
      totalReferrals: 3,
      depositingReferrals: 1,
      totalDeposit: 1250,
      totalCommission: 62.5,
      code: member.username,
      url: `https://heraklesbet.com/register?ref=${member.username}`,
      withdrawable: 62.5,
      members: [
        { id: "r-1", username: "selin55", name: "Selin Yılmaz", created_at: iso(20), deposit: 750, commission: 37.5, status: "Aktif", period: "Kas 2026" },
        { id: "r-2", username: "mert_k", name: "Mert Kılıç", created_at: iso(34), deposit: 500, commission: 25, status: "Aktif", period: "Kas 2026" },
        { id: "r-3", username: "ebru34", name: "Ebru Aksoy", created_at: iso(51), deposit: 0, commission: 0, status: "Pasif", period: "Eki 2026" },
      ],
      periods: [
        { period: "Kas 2026", deposit: 1250, status: "Hesaplanıyor", date: "01.12.2026" },
        { period: "Eki 2026", deposit: 0, status: "Ödendi", date: "01.11.2026" },
      ],
    },
    kycDocs: DEMO_KYC,
    logins: DEMO_LOGINS,
    twoFaEnabled: false,
    devices: DEMO_DEVICES,
  } as MemberDetailResult;
}
