import type { Member, KycDocument } from "@/lib/types";

/**
 * Üye detay sayfası (/users/:id) veri katmanı.
 * 13 sekmenin verisi tek çağrıda döner. Supabase yapılandırılmamış → demo.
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

export async function getMemberDetail(id: string): Promise<MemberDetailResult> {
  // Supabase yapılandırılmışsa gerçek sorgu; şimdilik demo (env yok → null)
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
