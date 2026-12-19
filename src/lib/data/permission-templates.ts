import { createServiceClient } from "@/lib/supabase";
import { io } from "next/cache";

/**
 * Yetki Şablonları (/permission-templates) veri katmanı.
 * Supabase: permission_templates (0005_admin_modules.sql).
 * DB yoksa/hata olursa demo şablonlara düşer (isDemo:true).
 */

export interface PermissionTemplate {
  id: string;
  name: string;
  permissions: string[];
}

export const ALL_PERMISSIONS = [
  "Üye görüntüle", "Üye düzenle", "Üye banla", "Yatırım onayla", "Çekim onayla",
  "Bakiye düzelt", "Bonus tanımla", "Bonus iptal et", "KYC onayla", "KYC reddet",
  "Destek yanıtla", "Risk uyarısı kapat", "Çoklu hesap karar ver", "Rapor indir",
  "Oyun yönet", "Sağlayıcı yönet", "Kategori yönet", "Site içeriği düzenle",
  "Operatör yönet", "Yetki şablonu düzenle", "Aktivite logları gör", "Ayarları düzenle",
  "Telegram bot yönet", "SMTP ayarları", "SMS ayarları", "Doğrulama ayarları",
];

/** Varsayılan şablonlar — DB yoksa ve "Varsayılanları Yükle" için. */
export const DEFAULT_TEMPLATES: PermissionTemplate[] = [
  { id: "fin", name: "Finans", permissions: ALL_PERMISSIONS.slice(0, 13) },
  {
    id: "support",
    name: "Canlı Destek",
    permissions: ["Üye görüntüle", "Destek yanıtla", "KYC onayla", "KYC reddet", "Aktivite logları gör"],
  },
  { id: "ops", name: "Operasyon", permissions: ALL_PERMISSIONS.slice(4, 20) },
  { id: "full", name: "Full Yetki", permissions: ALL_PERMISSIONS.slice(0, 22) },
  { id: "super", name: "Süper Admin", permissions: ALL_PERMISSIONS },
];

interface TemplateRow {
  id: string;
  name: string;
  permissions: string[];
}

export async function getPermissionTemplates(): Promise<{
  rows: PermissionTemplate[];
  isDemo: boolean;
}> {
  // Prerender'da fetch prerender bitiminde reddedilir — io() ile istek
  // anına ertelenir (Cache Components kuralı).
  await io();
  const db = createServiceClient();
  if (db) {
    try {
      const { data, error } = await db
        .from("permission_templates")
        .select("id, name, permissions")
        .order("created_at", { ascending: true });
      if (error) throw error;
      const rows = ((data ?? []) as unknown as TemplateRow[]).map((r) => ({
        id: r.id,
        name: r.name,
        permissions: Array.isArray(r.permissions) ? r.permissions : [],
      }));
      if (rows.length > 0) return { rows, isDemo: false };
    } catch (e) {
      console.error("[permission-templates] DB sorgusu başarısız, demo veriye düşülüyor:", e);
    }
  }
  return { rows: DEFAULT_TEMPLATES, isDemo: true };
}
