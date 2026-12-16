// Heraklesbet ön yüzü — etiket → rota eşlemesi.
// Anasayfa kartları, alt bilgi linkleri, menü öğeleri ve alt bardaki
// butonlar bu haritayla gerçek sayfalara yönlendirilir.
// "http" ile başlayan değerler yeni sekmede açılır (örn. Telegram).

export const LABEL_ROUTES: Record<string, string> = {
  /* Üst bar / alt bilgi — Hakkımızda alt sayfaları (info) */
  Hakkımızda: "/front/info/hakkimizda",
  "Bayilik Sistemi": "/front/info/bayilik-sistemi",
  Bayilik: "/front/info/bayilik-sistemi",
  Affiliate: "/front/info/bayilik-sistemi",
  "İletişim Kanallarımız": "/front/info/iletisim",
  İletişim: "/front/contact",
  Turnuvalar: "/front/tournaments",
  SSS: "/front/faq",

  /* Bahis bölümleri */
  "Spor Bahisleri": "/front/sports",
  "Canlı Bahisler": "/front/live",
  "Canlı Bahis": "/front/live",
  "Özel Oranlar": "/front/prelive",
  "Özel Oran": "/front/prelive",
  Kiron: "/front/virtual",
  "Sanal Süper Lig": "/front/prelive",
  "Sanal Bahis": "/front/virtual",
  Sanal: "/front/virtual",
  "E-Spor": "/front/espor",
  Tombala: "/front/tombala",

  /* Casino bölümleri */
  "Slot Casino": "/front/slot",
  "Canlı Casino": "/front/live-casino",
  "Diğer Oyunlar": "/front/other",
  Tapking: "/front/tapking",
  "Herakles.İO": "/front/io",
  "Herakles.IO": "/front/io",
  "Herakles.io": "/front/io",
  "Herakles Manager": "/front/manager",
  Manager: "/front/manager",

  /* Kartlar / aksiyonlar */
  Sponsorluk: "/front/sponsor",
  "Dikkat!": "https://t.me/heraklesbetadres",
  "Üyelik Oluştur": "/front/login?mode=register",
  "Arkadaşını Getir": "/front/referral",
  "V.I.P": "/front/vip",
  "V.I.P.": "/front/vip",
  Promosyonlar: "/front/promotions",
  Bildirimler: "/front/notifications",
  "Mobil Uygulama": "/front/app",
  "Mobil Uygulamalar": "/front/app",

  /* Yasal / bilgi sayfaları — info alanına bağlanır */
  "Lisans ve Güvenlik": "/front/info/lisans-ve-yasal-bilgiler",
  "Sorumlu Oyun": "/front/info/sorumlu-bahis",
  "Kullanım Şartları": "/front/info/kullanim-sartlari",
  "Gizlilik Politikası": "/front/privacy",

  /* Hakkımızda alt sayfaları (/front/info/[slug]) */
  "Lisans ve Yasal Bilgiler": "/front/info/lisans-ve-yasal-bilgiler",
  "Şikayet ve İtiraz": "/front/info/sikayet-ve-itiraz",
  "Adil Oyun RNG ve RTP": "/front/info/adil-oyun-rng-rtp",
  "Neden Heraklesbet?": "/front/info/neden-heraklesbet",
  "Neden Heraklesbet": "/front/info/neden-heraklesbet",
  "Para Çekme Kuralları": "/front/info/para-cekme-kurallari",
  "Genel Bonus Kuralları": "/front/info/genel-bonus-kurallari",
  "Sorumlu Bahis": "/front/info/sorumlu-bahis",
  "VIP Üyelik Sistemi": "/front/info/vip-uyelik-sistemi",
  Ofislerimiz: "/front/info/ofislerimiz",
};

/** Etiketten rota üretir; eşleşme yoksa null. */
export function routeForLabel(label: string): string | null {
  return LABEL_ROUTES[label.trim()] ?? null;
}

/** Dış bağlantı mı? (http/https) */
export function isExternalRoute(route: string): boolean {
  return /^https?:\/\//i.test(route);
}
