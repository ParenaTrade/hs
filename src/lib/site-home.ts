// Anasayfa ayarları (settings.site_home) — SAF model; istemci ve sunucu ortak kullanır.
// Admin paneli "Site İçeriği > Anasayfa / Açılış Pop-up'ları" sekmelerinden düzenler;
// /front bu ayarları /api/front/home ucundan okur (bakım modu, giriş modalı, açılış pop-up'ları).

export interface SiteHomeSlide {
  id: string;
  /** Yüklenmiş görsel (data URL) veya hazır yol — yoksa metin kartı olarak gösterilir. */
  image: string;
  /** WEB = masaüstü, MOBİL = dar ekran */
  scope: "WEB" | "MOBİL";
  /** Tıklama hedefi — /front rotaları önerilir. */
  href: string;
  /** Pop-up metni */
  alt: string;
  order: number;
  /** Zorunlu pop-up kapatılamaz, yalnızca butonla geçilir. */
  required: boolean;
}

export interface SiteHome {
  slides: SiteHomeSlide[];
  /** Sayfa açılışında giriş/promosyon modalı görünsün mü. */
  loginModal: boolean;
  /** Bakım modu — /front oyunculara bakım sayfası gösterir. */
  maintenance: boolean;
  updatedAt?: number;
}

export function defaultSiteHomeSlides(): SiteHomeSlide[] {
  return [
    { id: "hp1", image: "/heraklesbet/promo-1.webp", scope: "WEB", href: "/front/promotions", alt: "Hoş geldin bonusunuz hazır!", order: 10, required: false },
    { id: "hp2", image: "/heraklesbet/promo-2.webp", scope: "WEB", href: "/front/promotions", alt: "Yatırımınıza ekstra bonus fırsatı", order: 20, required: false },
    { id: "hp3", image: "/heraklesbet/promo-3.webp", scope: "MOBİL", href: "/front/promotions", alt: "Kayıp iadesi %20 — mobilde de geçerli", order: 30, required: false },
    { id: "hp4", image: "", scope: "MOBİL", href: "/front/sports", alt: "Spor bahislerinde yüksek oranlar", order: 40, required: false },
  ];
}

export function defaultSiteHome(): SiteHome {
  return {
    slides: defaultSiteHomeSlides(),
    loginModal: true,
    maintenance: false,
  };
}

/** Kayıtlı (DB) ayarları varsayılanlarla birleştirir. */
export function mergeSiteHome(saved: Partial<SiteHome> | null | undefined): SiteHome {
  const base = defaultSiteHome();
  if (!saved || typeof saved !== "object") return base;
  return {
    ...base,
    ...saved,
    slides: Array.isArray(saved.slides) ? saved.slides : base.slides,
  };
}
