import { createServiceClient } from "@/lib/supabase";

/**
 * Ayarlar (/mail-settings, /sms-settings, /verification-settings,
 * /telegram-bot, /mobil-uygulama, /site-content) veri katmanı.
 * Supabase: settings (key → jsonb) tablosu (0005_admin_modules.sql).
 * Tablo yoksa/doldurulmadıysa null döner; sayfa yerleşik varsayılanları kullanır.
 */

export const SETTING_KEYS = [
  "smtp",
  "sms",
  "verification",
  "telegram",
  "mobile_app",
  "site_home",
  "site_content",
] as const;

export type SettingKey = (typeof SETTING_KEYS)[number];

/** Tek bir ayar anahtarını okur; db yoksa/hata olursa null. */
export async function getSetting<T>(key: SettingKey): Promise<T | null> {
  const db = createServiceClient();
  if (!db) return null;
  try {
    const { data, error } = await db
      .from("settings")
      .select("value")
      .eq("key", key)
      .maybeSingle();
    if (error) throw error;
    return (data?.value as T) ?? null;
  } catch {
    return null;
  }
}

/** Birkaç anahtarın değerini tek sorguda alır. */
export async function getSettings<K extends SettingKey>(
  keys: readonly K[],
): Promise<Partial<Record<K, unknown>>> {
  const db = createServiceClient();
  if (!db) return {};
  try {
    const { data, error } = await db
      .from("settings")
      .select("key, value")
      .in("key", keys as unknown as string[]);
    if (error) throw error;
    const out: Partial<Record<K, unknown>> = {};
    for (const row of data ?? []) {
      out[row.key as K] = row.value;
    }
    return out;
  } catch {
    return {};
  }
}

/** Ayar yazar (upsert) + aktivite kaydı. Başarıda true. */
export async function saveSetting(
  key: SettingKey,
  value: unknown,
  meta?: { operator?: string; team?: string; summary?: string },
): Promise<boolean> {
  const db = createServiceClient();
  if (!db) return false;
  try {
    const { error } = await db
      .from("settings")
      .upsert(
        {
          key,
          value: value as never,
          updated_at: new Date().toISOString(),
          updated_by: meta?.operator ?? null,
        },
        { onConflict: "key" },
      );
    if (error) throw error;

    if (meta) {
      await db.from("activity_logs").insert({
        team: meta.team ?? "Admin",
        operator: meta.operator ?? "system",
        action: `settings.${key}`,
        summary: meta.summary ?? `Ayar güncellendi: ${key}`,
        target: key,
      });
    }
    return true;
  } catch {
    return false;
  }
}
