import { getSetting } from "@/lib/data/settings";
import { mergeFrontContent, type FrontContent } from "@/lib/front-content-core";
import { mergeSiteHome, type SiteHome } from "@/lib/site-home";

/**
 * Site içeriği (/front ana sayfa + Hakkımızda sayfaları) veri katmanı.
 * Supabase: settings anahtarı "site_content" (jsonb) — 0005_admin_modules.sql.
 * Kayıt yoksa/hata olursa yerleşik varsayılan içerik döner.
 */

/** /front içeriğini DB'den okur (yoksa varsayılan). */
export async function getSiteContent(): Promise<FrontContent> {
  const saved = await getSetting<Partial<FrontContent>>("site_content");
  return mergeFrontContent(saved);
}

/** Anasayfa ayarlarını (settings.site_home) DB'den okur — bakım modu, giriş modalı, açılış pop-up'ları. */
export async function getSiteHome(): Promise<SiteHome> {
  const saved = await getSetting<Partial<SiteHome>>("site_home");
  return mergeSiteHome(saved);
}
