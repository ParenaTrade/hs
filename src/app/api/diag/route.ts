import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

/**
 * GET /api/diag — ortam değişkenleri ve Supabase bağlantısı hakkında
 * güvenli (sır içermeyen) bilgi döndürür. Yalnızca tanı amaçlıdır.
 *
 * Sırlar (anahtarların tamamı) asla döndürülmez; JWT'lerin "role" iddiası
 * taban64 olarak çözülür — bu iddia zaten herkese açıktır.
 */

function keyRole(key: string | undefined): string {
  if (!key) return "missing";
  try {
    const payload = JSON.parse(Buffer.from(key.split(".")[1] ?? "", "base64").toString("utf8"));
    return String(payload.role ?? "unknown");
  } catch {
    return "unparsable";
  }
}

export async function GET() {
  // Üretimde tanı uç noktası yalnızca operatör oturumuyla okunur
  // (ortam bilgisi sızdırmayı önler); geliştirmede açıktır.
  if (process.env.NODE_ENV === "production") {
    const { getSession } = await import("@/lib/auth");
    const session = await getSession();
    if (!session) return NextResponse.json({ error: "Oturum bulunamadı." }, { status: 401 });
  }
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  let probe: { status: number; message: string } = { status: 0, message: "" };
  if (url && serviceKey) {
    try {
      const db = createClient(url, serviceKey, {
        auth: { persistSession: false, autoRefreshToken: false },
      });
      const { data, error } = await db.from("members").select("id").limit(1);
      probe = error
        ? { status: 0, message: `${error.code ?? ""} ${error.message}`.trim() }
        : { status: 200, message: `ok (${data?.length ?? 0} satır okundu)` };
    } catch (e) {
      probe = { status: 0, message: e instanceof Error ? e.message : String(e) };
    }
  }

  return NextResponse.json({
    url: url ? url.replace("https://", "") : "missing",
    serviceKeyRole: keyRole(serviceKey),
    anonKeyRole: keyRole(process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY),
    authSecret: process.env.AUTH_SECRET ? "set" : "missing",
    probe,
  });
}
