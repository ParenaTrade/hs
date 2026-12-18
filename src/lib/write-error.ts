import { NextResponse } from "next/server";

/**
 * Yazma hatasını HTTP yanıtına çevirir.
 *
 * Migration henüz Supabase SQL Editor'de çalıştırılmamışsa hata mesajı
 * teknik olur ("column … does not exist"). Bu durumda net bir yönlendirme
 * ekler; migration sonrası aynı yol normal mesajı döndürür.
 */
const HINT =
  "Migration henüz uygulanmadı — 0008_payment_methods.sql ve 0009_admin_module_writes.sql dosyalarını Supabase SQL Editor'de çalıştırın.";

const MISSING =
  /does not exist|undefined column|relation .* is not known|schema cache|could not find|42P01|42703|PGRST2/i;

export function writeError(
  error: { message?: string; code?: string } | null | undefined,
  status = 500,
): NextResponse {
  const msg = String(error?.message ?? "Bilinmeyen hata oluştu.");
  return NextResponse.json(
    { error: MISSING.test(msg) ? `${msg} — ${HINT}` : msg },
    { status },
  );
}
