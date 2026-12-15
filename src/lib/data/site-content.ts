import { getSetting } from "@/lib/data/settings";
import { mergeFrontContent, type FrontContent } from "@/lib/front-content-core";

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
