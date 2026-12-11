import { createClient, SupabaseClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

/**
 * Tarayıcı ve sunucu için ortak Supabase istemcisi (JWT'siz, salt-okunur).
 * Backoffice'in gerçek veri katmanı server-side'da service_role ile çalışır;
 * bu istemci yalnızca ortam değişkenlerinin doğrulanması ve tip kontrolü içindir.
 */
function create(): SupabaseClient {
  if (!url || !anonKey) {
    // Ortam değişkenleri yoksa sessizce devam et; sayfalar mock/boş veri gösterir.
    return createClient("https://placeholder.supabase.co", "placeholder", {
      auth: { persistSession: false },
    });
  }
  return createClient(url, anonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

export const supabase: SupabaseClient = create();

export const isSupabaseConfigured = Boolean(url && anonKey);

/**
 * Sunucu tarafı: service_role anahtarıyla (RLS bypass) istemci.
 * Sadece Server Components / Route Handlers / Server Actions içinde kullanın.
 */
export function createServiceClient(): SupabaseClient | null {
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceKey) return null;
  return createClient(url, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
