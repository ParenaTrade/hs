import { NextResponse } from "next/server";
import { authenticate, setSession } from "@/lib/auth";
import { createServiceClient } from "@/lib/supabase";

/** user_agent → kısa cihaz etiketi (operator_sessions.device). */
function deviceLabel(ua: string | null): string {
  const s = ua ?? "";
  const browser =
    /Edg\//.test(s) ? "Edge" :
    /OPR\//.test(s) ? "Opera" :
    /Firefox\//.test(s) ? "Firefox" :
    /Chrome\//.test(s) ? "Chrome" :
    /Safari\//.test(s) ? "Safari" : "Bilinmeyen";
  const os =
    /iPhone|iPad|iPod/.test(s) ? "iOS" :
    /Android/.test(s) ? "Android" :
    /Mac OS X|Macintosh/.test(s) ? "macOS" :
    /Windows/.test(s) ? "Windows" :
    /Linux/.test(s) ? "Linux" : "Bilinmeyen";
  return `${browser} · ${os}`;
}

export async function POST(req: Request) {
  let body: { username?: string; password?: string };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Geçersiz istek." }, { status: 400 });
  }

  const { username, password } = body;
  if (!username || !password) {
    return NextResponse.json(
      { error: "Kullanıcı adı ve şifre zorunludur." },
      { status: 400 },
    );
  }

  const operator = await authenticate(username, password);
  if (!operator) {
    return NextResponse.json(
      { error: "Kullanıcı adı veya şifre hatalı." },
      { status: 401 },
    );
  }

  const twoFactor = operator.twoFactor;
  if (!twoFactor) {
    await setSession({
      ...operator,
      exp: Date.now() + 12 * 60 * 60 * 1000,
    });
  }

  // Açık oturum kaydı (Güvenlik sayfası + Çevrimiçi Üyeler sekmesi)
  const db = createServiceClient();
  if (db && operator.sub !== "demo") {
    const ip =
      (req.headers.get("x-forwarded-for") ?? "").split(",")[0]?.trim() ||
      req.headers.get("x-real-ip") ||
      "—";
    const ua = req.headers.get("user-agent");
    const { error } = await db.from("operator_sessions").insert({
      operator_id: operator.sub,
      device: deviceLabel(ua),
      ip,
      user_agent: ua,
    });
    if (error) console.error("[auth] operator_session insert:", error);
  }

  // 2FA açık hesapta henüz oturum açılmaz; istemci /login/2fa'ya yönlenir.
  return NextResponse.json({ ok: true, twoFactor });
}
