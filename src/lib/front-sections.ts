// Heraklesbet ön yüz bölüm tanımları — /front/[section] rotaları.
// Saf veri modülü: istemci/sunucu tarafında güvenle içe aktarılır.

import type { FrontIconName } from "./front-content";

export type SectionKind =
  | "odds"
  | "live"
  | "special"
  | "virtual"
  | "casino"
  | "livecasino"
  | "promo"
  | "minigames"
  | "manager"
  | "info";

export interface FrontSection {
  slug: string;
  title: string;
  kicker: string;
  lead: string;
  kind: SectionKind;
  icon: FrontIconName;
  features?: { title: string; desc: string }[];
  /** Liste kartları (turnuvalar, duyurular) */
  list?: { title: string; meta: string; note?: string }[];
  /** Tablo (VIP kademeleri vb.) */
  table?: { head: string[]; rows: string[][] };
  /** İletişim kanalları */
  channels?: { label: string; value: string }[];
  /** SSS */
  faq?: { q: string; a: string }[];
  /** Davet kodu kutusu */
  referralCode?: string;
  /** Video bağlantısı (Herakles Manager) */
  videoUrl?: string;
  /** Sayfa sonu aksiyonu */
  cta?: { label: string; route: string };
}

/* ── Bölümler ──────────────────────────────────────────────────────── */

export const FRONT_SECTIONS: FrontSection[] = [
  {
    slug: "sports",
    title: "Spor Bahisleri",
    kicker: "PRE-MATCH",
    lead: "Futboldan buz hokeyine yüzlerce ligde maç öncesi bahisler, yüksek oranlar ve detaylı istatistikler tek ekranda.",
    kind: "odds",
    icon: "trophy",
    cta: { label: "Canlı Bahislere Geç", route: "/front/live" },
  },
  {
    slug: "live",
    title: "Canlı Bahisler",
    kicker: "LIVE",
    lead: "Maçlar devam ederken değişen oranlar, anlık skorlar ve dakika dakika bahis keyfi.",
    kind: "live",
    icon: "timer",
    cta: { label: "Maç Öncesi Oranlar", route: "/front/sports" },
  },
  {
    slug: "prelive",
    title: "Özel Oranlar",
    kicker: "SPECIAL ODDS",
    lead: "Seçilmiş maçlarda piyasanın üzerinde boost edilmiş özel oranlar — kazancınızı katlayın.",
    kind: "special",
    icon: "zap",
    features: [
      { title: "Yüksek Boost", desc: "Seçili maçlarda oranlar piyasanın %30 üzerinde." },
      { title: "Tek Maç Kullanım", desc: "Her üyeye özel günlük özel oran hakkı." },
      { title: "Anında Sonuç", desc: "Maç biter bitmez kazancınız bakiyenize işlenir." },
    ],
  },
  {
    slug: "virtual",
    title: "Kiron — Sanal Sporlar",
    kicker: "VIRTUAL",
    lead: "7/24 çalışan sanal futbol, at yarışı, tenis ve daha fazlası; her birkaç dakikada yeni müsabaka.",
    kind: "virtual",
    icon: "gamepad",
    cta: { label: "Sanal Süper Lig Oranları", route: "/front/prelive" },
  },
  {
    slug: "slot",
    title: "Slot Casino",
    kicker: "SLOTS",
    lead: "Pragmatic Play, Playson, Endorphina ve daha fazlasından binlerce slot oyunu.",
    kind: "casino",
    icon: "cherry",
  },
  {
    slug: "live-casino",
    title: "Canlı Casino",
    kicker: "LIVE DEALERS",
    lead: "Gerçek krupiyelerle rulet, blackjack, bakara ve poker masaları — HD yayında.",
    kind: "livecasino",
    icon: "spade",
  },
  {
    slug: "other",
    title: "Diğer Oyunlar",
    kicker: "GAMES",
    lead: "Bingo, kazı kazan, crash oyunları ve daha fazlası — hepsi tek lobide.",
    kind: "casino",
    icon: "star",
  },
  {
    slug: "tapking",
    title: "Tapking",
    kicker: "TAPKING",
    lead: "Hızlı turlu arcade oyunları: yüksek çarpan, anlık sonuç, tek dokunuşla kazanç.",
    kind: "minigames",
    icon: "gamepad",
  },
  {
    slug: "io",
    title: "Herakles.İO",
    kicker: "MINI GAMES",
    lead: "Mines, Plinko, Crash ve daha fazlası — algoritması doğrulanabilir mini oyunlar.",
    kind: "minigames",
    icon: "gamepad",
  },
  {
    slug: "manager",
    title: "Herakles Manager",
    kicker: "MANAGER",
    lead: "Yatırım ve çekimlerinizi yönetmenin en hızlı yolu: tek panelde tüm finansal hareketleriniz.",
    kind: "manager",
    icon: "star",
    videoUrl: "https://streamable.com/jq3pn2",
    features: [
      { title: "Anlık Bakiye", desc: "Tüm cüzdanlarınız tek ekranda, gerçek zamanlı." },
      { title: "Hızlı Çekim", desc: "Çekim taleplerinizi saniyeler içinde yönetin." },
      { title: "İşlem Geçmişi", desc: "Filtrelenebilir yatırım/çekim kayıtları ve raporlar." },
    ],
  },
  {
    slug: "promotions",
    title: "Promosyonlar",
    kicker: "BONUSES",
    lead: "Hoş geldin bonusundan kayıp iadesine, ücretsiz spinlerden turnuva ödüllerine tüm fırsatlar.",
    kind: "promo",
    icon: "gift",
  },
  {
    slug: "sponsor",
    title: "Sponsorluk",
    kicker: "SPONSORSHIP",
    lead: "Heraklesbet spor kulüplerini, turnuvaları ve topluluk projelerini destekler.",
    kind: "info",
    icon: "crown",
    features: [
      { title: "Spor Kulüpleri", desc: "Futbol ve e-spor kulüpleriyle forma sponsorlukları." },
      { title: "Turnuvalar", desc: "Slot ve poker turnuvalarında ödül havuzları." },
      { title: "Topluluk", desc: "Yerel etkinlik ve topluluk projelerine destek." },
    ],
    cta: { label: "Sponsorluk Başvurusu", route: "/front/contact" },
  },
  {
    slug: "about",
    title: "Hakkımızda",
    kicker: "ABOUT",
    lead: "Heraklesbet, Curaçao lisansı altında faaliyet gösteren, oyuncu odaklı bir eğlence platformudur.",
    kind: "info",
    icon: "crown",
    features: [
      { title: "Lisanslı Altyapı", desc: "Curaçao eGaming denetiminde, adil oyun sertifikalı." },
      { title: "7/24 Destek", desc: "Her an yanında olan canlı destek ekibi." },
      { title: "Anında Ödeme", desc: "Ortalama 5 dakikada yatırım, 15 dakikada çekim." },
    ],
    list: [
      { title: "Kuruluş", meta: "2020 — Curaçao" },
      { title: "Lisans", meta: "8048/JAZ2026-001" },
      { title: "Oyun Sağlayıcısı", meta: "60+ firma, 5.000+ oyun" },
    ],
  },
  {
    slug: "affiliate",
    title: "Bayilik Sistemi",
    kicker: "AFFILIATE",
    lead: "Heraklesbet bayisi olun, oyuncu hacminizden düzenli kazanç elde edin.",
    kind: "info",
    icon: "crown",
    features: [
      { title: "Yüksek Komisyon", desc: "Net kayıp üzerinden %35'e varan paylaşım." },
      { title: "Anlık Rapor", desc: "Alt oyuncularınızın hareketlerini canlı izleyin." },
      { title: "Kişisel Temsilci", desc: "Bayilere özel 7/24 destek temsilcisi." },
    ],
    list: [
      { title: "Başvuru", meta: "Form doldurun, 24 saatte onay" },
      { title: "Ödeme", meta: "Haftalık, minimum 500 ₺" },
      { title: "Alt Oyuncu", meta: "Sınırsız alt üye ekleme" },
    ],
    cta: { label: "Bayi Başvurusu", route: "/front/contact" },
  },
  {
    slug: "contact",
    title: "İletişim Kanallarımız",
    kicker: "CONTACT",
    lead: "Bize dilediğiniz kanaldan ulaşın; ortalam yanıt süremiz 2 dakikadır.",
    kind: "info",
    icon: "headphones",
    channels: [
      { label: "Canlı Destek", value: "7/24 — sayfanın sağ altındaki buton" },
      { label: "Telegram", value: "https://t.me/heraklesbetadres" },
      { label: "E-posta", value: "destek@heraklesbet.com" },
      { label: "WhatsApp", value: "+90 500 000 00 00" },
    ],
    cta: { label: "Telegram'a Yaz", route: "https://t.me/heraklesbetadres" },
  },
  {
    slug: "tournaments",
    title: "Turnuvalar",
    kicker: "TOURNAMENTS",
    lead: "Slot ve canlı casino turnuvalarında ödül havuzları her hafta yenilenir.",
    kind: "info",
    icon: "trophy",
    list: [
      { title: "Zeus'un Şefkati Slot Turnuvası", meta: "Ödül Havuzu 2.500.000 ₺", note: "3 gün kaldı" },
      { title: "Canlı Rulet Maratonu", meta: "Ödül Havuzu 750.000 ₺", note: "6 gün kaldı" },
      { title: "Sweet Bonanza Freespin Yarışı", meta: "Ödül Havuzu 500.000 ₺", note: "Yakında" },
      { title: "Kiron Sanal Sporlar Kupası", meta: "Ödül Havuzu 250.000 ₺", note: "10 gün kaldı" },
    ],
    cta: { label: "Turnuvaya Katıl", route: "/front/login?mode=register" },
  },
  {
    slug: "vip",
    title: "V.I.P. Kulübü",
    kicker: "VIP CLUB",
    lead: "Heraklesbet VIP üyeleri özel bonuslar, limitsiz çekim ve kişisel danışman ayrıcalığı yaşar.",
    kind: "info",
    icon: "crown",
    table: {
      head: ["Kademe", "Aylık Yatırım", "Günlük Çekim", "Kayıp Bonusu"],
      rows: [
        ["Bronz", "5.000 ₺", "10.000 ₺", "%5"],
        ["Gümüş", "25.000 ₺", "25.000 ₺", "%8"],
        ["Altın", "100.000 ₺", "50.000 ₺", "%12"],
        ["Elmas", "500.000 ₺", "Sınırsız", "%18"],
      ],
    },
    features: [
      { title: "Kişisel Danışman", desc: "Altın kademeden itibaren 7/24 VIP temsilcisi." },
      { title: "Limitsiz Çekim", desc: "Elmas kademe için günlük çekim sınırı yok." },
      { title: "Özel Etkinlik", desc: "VIP üyelere özel davetler ve sürpriz hediyeler." },
    ],
    cta: { label: "VIP Ol", route: "/front/login?mode=register" },
  },
  {
    slug: "referral",
    title: "Arkadaşını Getir",
    kicker: "REFERANS",
    lead: "Arkadaşlarınızı davet edin, onlar oynadıkça siz her yatırımlarından %10 komisyon kazanın.",
    kind: "info",
    icon: "user-plus",
    referralCode: "HERAKLES-8241",
    features: [
      { title: "%10 Komisyon", desc: "Davet ettiğiniz her oyuncunun kaybından kazanın." },
      { title: "Sınırsız Davet", desc: "Ne kadar çok arkadaş, o kadar çok kazanç." },
      { title: "Anında Ödeme", desc: "Komisyonlarınız bakiyenize otomatik işlenir." },
    ],
    cta: { label: "Hemen Üye Ol", route: "/front/login?mode=register" },
  },
  {
    slug: "espor",
    title: "E-Spor",
    kicker: "ESPORTS",
    lead: "CS2, LoL, Dota 2 ve Valorant maçlarına maç öncesi ve canlı bahis yapın.",
    kind: "odds",
    icon: "gamepad",
  },
  {
    slug: "tombala",
    title: "Tombala",
    kicker: "BINGO",
    lead: "Klasik tombala odalarında şansınızı deneyin; her odada farklı ödül havuzu.",
    kind: "casino",
    icon: "ticket",
  },
  {
    slug: "notifications",
    title: "Bildirimler",
    kicker: "NOTIFICATIONS",
    lead: "Bonus haberleri, maç hatırlatmaları ve kampanya duyuruları burada listelenir.",
    kind: "info",
    icon: "bell",
    list: [
      { title: "Hoş geldin bonusunuz hazır!", meta: "Bugün 10:24", note: "Yeni" },
      { title: "Zeus turnuvası başladı", meta: "Dün 18:00", note: "" },
      { title: "Çekim talebiniz onaylandı", meta: "Dün 12:47", note: "" },
    ],
    cta: { label: "Promosyonları Gör", route: "/front/promotions" },
  },
  {
    slug: "app",
    title: "Mobil Uygulama",
    kicker: "MOBILE APP",
    lead: "Heraklesbet uygulamasıyla bahis ve casino her an cebinizde — iOS ve Android.",
    kind: "info",
    icon: "smartphone",
    features: [
      { title: "iOS & Android", desc: "Her iki platform için optimize edilmiş uygulama." },
      { title: "Hızlı Giriş", desc: "Biyometrik giriş ile tek dokunuşla oturum." },
      { title: "Anlık Bildirim", desc: "Kampanya ve maç bildirimlerini anında alın." },
    ],
    cta: { label: "Uygulamayı İndir", route: "/front" },
  },
  {
    slug: "license",
    title: "Lisans ve Güvenlik",
    kicker: "SECURITY",
    lead: "Heraklesbet Curaçao eGaming lisansı ile faaliyet gösterir; tüm veriler 256-bit SSL ile şifrelenir.",
    kind: "info",
    icon: "flag",
    list: [
      { title: "Lisans No", meta: "8048/JAZ2026-001" },
      { title: "SSL Şifreleme", meta: "256-bit — tüm işlemler" },
      { title: "Adil Oyun", meta: "RNG sertifikalı, bağımsız denetim" },
    ],
  },
  {
    slug: "responsible",
    title: "Sorumlu Oyun",
    kicker: "PLAY RESPONSIBLY",
    lead: "Bahis bir eğlence şeklidir. Bakiye sınırları koyun, kaybetmeyi göze alamayacağınız tutarla oynamayın.",
    kind: "info",
    icon: "alert",
    features: [
      { title: "Para Yatırma Limiti", desc: "Günlük/haftalık yatırım limitinizi kendiniz belirleyin." },
      { title: "Mola Verme", desc: "Hesabınızı geçici veya kalıcı olarak askıya alın." },
      { title: "Destek Hatları", desc: "18 yaş altı erişimi engelleyin, bağımlılık durumunda uzman desteği alın." },
    ],
  },
  {
    slug: "terms",
    title: "Kullanım Şartları",
    kicker: "TERMS",
    lead: "Heraklesbet hizmetlerini kullanarak aşağıdaki şartları kabul etmiş sayılırsınız.",
    kind: "info",
    icon: "flag",
    list: [
      { title: "Yaş sınırı", meta: "18 yaşından küçükler oynayamaz." },
      { title: "Tek hesap", meta: "Üye başına bir hesap açılabilir." },
      { title: "Bonus çevrimi", meta: "Bonus şartları promosyon sayfasında belirtilir." },
      { title: "Hesap doğrulama", meta: "Çekim öncesi kimlik doğrulaması istenir." },
    ],
  },
  {
    slug: "privacy",
    title: "Gizlilik Politikası",
    kicker: "PRIVACY",
    lead: "Kişisel verileriniz KVKK kapsamında işlenir, üçüncü taraflarla paylaşılmaz.",
    kind: "info",
    icon: "flag",
    list: [
      { title: "Toplanan veriler", meta: "Kimlik ve iletişim bilgileri" },
      { title: "Saklama süresi", meta: "Mevzuat gereği 5 yıl" },
      { title: "Paylaşım", meta: "Yasal zorunluluk hariç paylaşılmaz" },
    ],
  },
  {
    slug: "faq",
    title: "Sıkça Sorulan Sorular",
    kicker: "FAQ",
    lead: "Merak ettiğiniz her şeyin yanıtı burada.",
    kind: "info",
    icon: "search",
    faq: [
      { q: "Para yatırma ne kadar sürede hesaba geçer?", a: "Havale/EFT ve Papara gibi yöntemlerde ortalama 5 dakika, kripto yatırımlarında blok onayına bağlı olarak 1-10 dakika." },
      { q: "Çekim için belge gerekli mi?", a: "İlk çekimde kimlik doğrulaması için tek seferlik belge istenir; sonrasında belgesiz çekim yapabilirsiniz." },
      { q: "Bonusumu nasıl aktifleştiririm?", a: "Promosyonlar sayfasından bonusu seçip 'Katıl' düğmesine basın, ardından yatırımı yapın — bonus otomatik tanımlanır." },
      { q: "Şifremi unuttum ne yapmalıyım?", a: "Giriş ekranındaki 'Şifreni Sıfırla' sekmesinden e-posta adresinize sıfırlama bağlantısı gönderin." },
      { q: "Mobil uygulama var mı?", a: "Evet, iOS ve Android için uygulamamız mevcut; Mobil Uygulama sayfasından indirebilirsiniz." },
    ],
  },
];

export function getSection(slug: string): FrontSection | undefined {
  return FRONT_SECTIONS.find((s) => s.slug === slug);
}

/* ── Demo bahis verisi (sports / live / prelive) ────────────────────── */

export interface DemoMatch {
  time: string;
  home: string;
  away: string;
  odds: [string, string, string];
  markets: number;
}

export interface DemoLeague {
  sport: string;
  country: string;
  name: string;
  matches: DemoMatch[];
}

export const SPORT_TABS = ["Futbol", "Basketbol", "Tenis", "Voleybol", "Hentbol", "Buz Hokeyi"];

export const DEMO_LEAGUES: DemoLeague[] = [
  {
    sport: "Futbol",
    country: "Türkiye",
    name: "Süper Lig",
    matches: [
      { time: "20:00", home: "Galatasaray", away: "Fenerbahçe", odds: ["1.85", "3.40", "4.10"], markets: 182 },
      { time: "20:00", home: "Beşiktaş", away: "Trabzonspor", odds: ["2.05", "3.30", "3.55"], markets: 164 },
      { time: "17:00", home: "Başakşehir", away: "Kasımpaşa", odds: ["1.72", "3.75", "4.60"], markets: 143 },
    ],
  },
  {
    sport: "Futbol",
    country: "İngiltere",
    name: "Premier Lig",
    matches: [
      { time: "22:00", home: "Manchester City", away: "Arsenal", odds: ["1.66", "3.90", "5.20"], markets: 210 },
      { time: "19:30", home: "Liverpool", away: "Chelsea", odds: ["1.90", "3.55", "4.00"], markets: 198 },
      { time: "19:30", home: "Tottenham", away: "Newcastle", odds: ["2.20", "3.45", "3.15"], markets: 176 },
    ],
  },
  {
    sport: "Futbol",
    country: "İspanya",
    name: "La Liga",
    matches: [
      { time: "23:00", home: "Real Madrid", away: "Barcelona", odds: ["2.15", "3.40", "3.30"], markets: 231 },
      { time: "21:00", home: "Atletico Madrid", away: "Sevilla", odds: ["1.74", "3.60", "4.80"], markets: 158 },
    ],
  },
  {
    sport: "Basketbol",
    country: "Türkiye",
    name: "Basketbol Süper Ligi",
    matches: [
      { time: "18:00", home: "Anadolu Efes", away: "Fenerbahçe Beko", odds: ["1.70", "—", "2.12"], markets: 94 },
      { time: "20:15", home: "Galatasaray", away: "Beşiktaş", odds: ["1.55", "—", "2.45"], markets: 87 },
    ],
  },
  {
    sport: "Tenis",
    country: "ATP",
    name: "Monte-Carlo Masters",
    matches: [
      { time: "15:00", home: "C. Alcaraz", away: "J. Sinner", odds: ["1.78", "—", "2.05"], markets: 76 },
      { time: "17:30", home: "D. Medvedev", away: "A. Zverev", odds: ["2.10", "—", "1.72"], markets: 68 },
    ],
  },
  {
    sport: "Voleybol",
    country: "Türkiye",
    name: "Sultanlar Ligi",
    matches: [
      { time: "16:00", home: "VakıfBank", away: "Eczacıbaşı", odds: ["1.62", "—", "2.30"], markets: 52 },
    ],
  },
];

export const ESPORT_TABS = ["CS2", "LoL", "Dota 2", "Valorant"];

export const DEMO_ESPORT: DemoLeague[] = [
  {
    sport: "CS2",
    country: "ESL",
    name: "Pro League Season 22",
    matches: [
      { time: "18:00", home: "Natus Vincere", away: "FaZe Clan", odds: ["1.75", "—", "2.10"], markets: 64 },
      { time: "21:00", home: "G2 Esports", away: "Team Vitality", odds: ["2.05", "—", "1.78"], markets: 58 },
    ],
  },
  {
    sport: "LoL",
    country: "Riot",
    name: "LCK Summer",
    matches: [
      { time: "16:00", home: "T1", away: "Gen.G", odds: ["2.20", "—", "1.65"], markets: 47 },
      { time: "19:00", home: "Damwon", away: "Hanwha", odds: ["1.55", "—", "2.45"], markets: 39 },
    ],
  },
  {
    sport: "Dota 2",
    country: "DreamLeague",
    name: "Season 26",
    matches: [
      { time: "17:30", home: "Team Spirit", away: "Gaimin Gladiators", odds: ["1.90", "—", "1.92"], markets: 52 },
    ],
  },
  {
    sport: "Valorant",
    country: "VCT",
    name: "EMEA League",
    matches: [
      { time: "20:00", home: "Fnatic", away: "Team Heretics", odds: ["1.68", "—", "2.25"], markets: 41 },
    ],
  },
];

export interface DemoLive {
  id: string;
  minute: number;
  added: boolean;
  sport: string;
  league: string;
  home: string;
  away: string;
  score: string;
  odds: [string, string, string];
}

export const DEMO_LIVE: DemoLive[] = [
  { id: "l1", minute: 67, added: false, sport: "Futbol", league: "Süper Lig", home: "Galatasaray", away: "Konyaspor", score: "2 - 1", odds: ["1.35", "4.90", "8.50"] },
  { id: "l2", minute: 23, added: false, sport: "Futbol", league: "Premier Lig", home: "Brighton", away: "Everton", score: "0 - 0", odds: ["2.10", "3.20", "3.75"] },
  { id: "l3", minute: 41, added: false, sport: "Basketbol", league: "Euroleague", home: "Real Madrid", away: "Panathinaikos", score: "48 - 52", odds: ["1.95", "—", "1.85"] },
  { id: "l4", minute: 12, added: false, sport: "Futbol", league: "La Liga", home: "Girona", away: "Betis", score: "1 - 0", odds: ["1.60", "3.85", "5.60"] },
  { id: "l5", minute: 55, added: false, sport: "Tenis", league: "ATP Monte-Carlo", home: "S. Tsitsipas", away: "H. Rune", score: "1 - 0", odds: ["1.48", "—", "2.65"] },
  { id: "l6", minute: 78, added: false, sport: "Voleybol", league: "Sultanlar Ligi", home: "Fenerbahçe", away: "Türk Telekom", score: "2 - 1", odds: ["1.72", "—", "2.08"] },
  { id: "l7", minute: 5, added: false, sport: "Futbol", league: "Bundesliga", home: "Leverkusen", away: "Stuttgart", score: "0 - 0", odds: ["1.55", "4.20", "5.40"] },
  { id: "l8", minute: 34, added: false, sport: "Basketbol", league: "NBA", home: "Boston", away: "Miami", score: "51 - 47", odds: ["1.42", "—", "2.90"] },
];

export interface SpecialOdd {
  id: string;
  league: string;
  time: string;
  home: string;
  away: string;
  base: string;
  boosted: string;
}

export const SPECIAL_ODDS: SpecialOdd[] = [
  { id: "s1", league: "Süper Lig", time: "20:00", home: "Galatasaray", away: "Fenerbahçe", base: "1.85", boosted: "2.45" },
  { id: "s2", league: "Premier Lig", time: "22:00", home: "Manchester City", away: "Arsenal", base: "1.66", boosted: "2.10" },
  { id: "s3", league: "La Liga", time: "23:00", home: "Real Madrid", away: "Barcelona", base: "2.15", boosted: "2.80" },
  { id: "s4", league: "Süper Lig", time: "20:00", home: "Beşiktaş", away: "Trabzonspor", base: "2.05", boosted: "2.55" },
  { id: "s5", league: "Bundesliga", time: "19:30", home: "Bayern Münih", away: "Dortmund", base: "1.72", boosted: "2.25" },
  { id: "s6", league: "Serie A", time: "21:45", home: "Inter", away: "Milan", base: "1.95", boosted: "2.40" },
];

/* ── Demo casino verisi ─────────────────────────────────────────────── */

export const VIRTUAL_GAMES = [
  { name: "Sanal Futbol", emoji: "⚽", desc: "Her 3 dakikada yeni maç", seconds: 180 },
  { name: "Sanal At Yarışı", emoji: "🐎", desc: "6 atlı koşular, 2 dakikada bir", seconds: 120 },
  { name: "Sanal Tazı Yarışı", emoji: "🐕", desc: "Yüksek tempolu tazı koşuları", seconds: 90 },
  { name: "Sanal Tenis", emoji: "🎾", desc: "Set başına canlı oranlar", seconds: 240 },
  { name: "Sanal Basketbol", emoji: "🏀", desc: "4 dakikalık simülasyonlar", seconds: 150 },
  { name: "Sanal Araba Yarışı", emoji: "🏎️", desc: "Tur başına bahis imkânı", seconds: 200 },
];

export const SLOT_PROVIDERS = ["Tümü", "Pragmatic Play", "Playson", "Endorphina", "Playtech", "Betsoft", "VoltEnt"];

export const SLOT_GAMES = [
  { name: "Sweet Bonanza 1000", provider: "Pragmatic Play", hot: true },
  { name: "Gates of Olympus", provider: "Pragmatic Play", hot: true },
  { name: "Big Bass Splash", provider: "Pragmatic Play", hot: false },
  { name: "Starlight Princess", provider: "Pragmatic Play", hot: false },
  { name: "Book of Gold", provider: "Playson", hot: false },
  { name: "Clover Gold", provider: "Playson", hot: true },
  { name: "40 Shining Crown", provider: "Playtech", hot: false },
  { name: "Vampires Lair", provider: "Endorphina", hot: false },
  { name: "Fire Joker", provider: "Playtech", hot: false },
  { name: "Saray Ruyasi", provider: "VoltEnt", hot: true },
  { name: "The Dog House", provider: "Pragmatic Play", hot: false },
  { name: "Fruity Time", provider: "Betsoft", hot: false },
  { name: "Royal Coins 2", provider: "Playson", hot: false },
  { name: "Buffalo Power", provider: "Playson", hot: true },
  { name: "Lucky Streak 3", provider: "Endorphina", hot: false },
  { name: "Mega Fire Blaze", provider: "Playtech", hot: false },
  { name: "Sugar Rush", provider: "Pragmatic Play", hot: true },
  { name: "Cleopatra's Fortune", provider: "Betsoft", hot: false },
];

export const CASINO_TABLES = [
  { name: "Lightning Roulette", kind: "Rulet", min: "10 ₺", emoji: "🎡" },
  { name: "Blackjack VIP", kind: "Blackjack", min: "100 ₺", emoji: "🃏" },
  { name: "Speed Baccarat", kind: "Bakara", min: "25 ₺", emoji: "🎴" },
  { name: "Texas Hold'em", kind: "Poker", min: "50 ₺", emoji: "♠️" },
  { name: "Crazy Time", kind: "Oyun Show", min: "5 ₺", emoji: "🎡" },
  { name: "Sic Bo", kind: "Zar", min: "10 ₺", emoji: "🎲" },
];

export const MINI_GAMES = [
  { name: "Mines", desc: "Madeni patlatmadan çarpanı büyüt", emoji: "💣" },
  { name: "Plinko", desc: "Topu düşür, çarpanı yakala", emoji: "📉" },
  { name: "Crash", desc: "Uçmadan önce nakde çevir", emoji: "🚀" },
  { name: "Dice", desc: "Kendi riskini seç, atışı yap", emoji: "🎲" },
  { name: "Wheel", desc: "Çarkı çevir, büyük ödülü kap", emoji: "🎡" },
  { name: "Limbo", desc: "Hedef çarpanı belirle, kazan", emoji: "🎯" },
];

export const OTHER_GAMES = [
  { name: "Kazı Kazan", sub: "Anında Kazanç", hot: true },
  { name: "Bingo", sub: "Şans Oyunu" },
  { name: "Loto", sub: "Haftalık Çekiliş" },
  { name: "Aviator", sub: "Crash" },
  { name: "Plinko", sub: "Mini Oyun" },
  { name: "Mines", sub: "Mini Oyun" },
  { name: "Sic Bo", sub: "Zar" },
  { name: "Çarkıfelek", sub: "Oyun Show", hot: true },
];

export const BINGO_ROOMS = [
  { name: "Oda 1 — 500 ₺ Ödül", sub: "7/24 · 26 kişi", hot: true },
  { name: "Oda 2 — 1.000 ₺ Ödül", sub: "7/24 · 18 kişi" },
  { name: "VIP Oda — 5.000 ₺ Ödül", sub: "Saat başı · 12 kişi", hot: true },
  { name: "Hızlı Oda — 250 ₺ Ödül", sub: "Her 5 dakikada" },
  { name: "Turnuva Odası — 10.000 ₺", sub: "Pazar 21:00" },
  { name: "Başlangıç Odası", sub: "Yeni üyeler için" },
];

export interface PromoItem {
  id: string;
  title: string;
  badge: string;
  tag: string;
  desc: string;
  conditions: string[];
}

export const PROMOTIONS: PromoItem[] = [
  {
    id: "p1",
    title: "Hoş Geldin Bonusu",
    badge: "%100",
    tag: "Yeni Üyelik",
    desc: "İlk yatırımınızın %100'üne kadar bonus, 5.000 ₺'ye kadar.",
    conditions: ["Minimum yatırım 100 ₺", "35 kat çevrim şartı", "Spor veya casinoda kullanılabilir"],
  },
  {
    id: "p2",
    title: "Yatırım Bonusu",
    badge: "%50",
    tag: "Her Yatırım",
    desc: "Her yatırımınıza %50'ye varan ek bakiye.",
    conditions: ["Minimum yatırım 250 ₺", "Günde bir kez kullanılabilir", "20 kat çevrim şartı"],
  },
  {
    id: "p3",
    title: "Kayıp Bonusu",
    badge: "%20",
    tag: "Günlük",
    desc: "Günlük net kaybınızın %20'sine kadar iade.",
    conditions: ["Minimum kayıp 500 ₺", "Ertesi gün hesaba tanımlanır", "5 kat çevrim şartı"],
  },
  {
    id: "p4",
    title: "Haftalık Kayıp Bonusu",
    badge: "%25",
    tag: "Haftalık",
    desc: "Her pazartesi haftalık kaybınızın %25'i iade edilir.",
    conditions: ["Pazartesi 00:00 - Pazar 23:59 arası", "7 kat çevrim şartı", "Tüm üyeler için"],
  },
  {
    id: "p5",
    title: "FreeSpin Şöleni",
    badge: "150 FS",
    tag: "Slot",
    desc: "Seçili slotlarda 150 freespin kazanın.",
    conditions: ["Minimum yatırım 500 ₺", "Freespinler 3 gün geçerlidir", "Kazanç üst limiti 2.500 ₺"],
  },
  {
    id: "p6",
    title: "Kombine Kupası",
    badge: "%30",
    tag: "Spor",
    desc: "4'lü ve üzeri kombine kuponlarınıza %30 ek kazanç.",
    conditions: ["Minimum 4 maç", "Her maç min. 1.30 oran", "Kazanç %30 artar"],
  },
];
