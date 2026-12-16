import { NextResponse } from "next/server";
import {
  authenticate,
  clientIp,
  deviceLabel,
  setPending2FA,
  setSession,
} from "@/lib/auth";
import { createServiceClient } from "@/lib/supabase";
import { rateLimit } from "@/lib/rate-limit";

/**
 * POST /api/auth/login — operatör girişi.
 * - IP + kullanıcı adı başına10 deneme / 10 dakika (brute-force).
 * - 2FA açık hesapta oturum açılmaz;5 dakikalık bekleyen-2FA cookie'si
 *   verilir, istemci /login/2fa'ya yönlendirilir.
 * - Başarıda açık oturum (operator_sessions) + activity_logs kaydı.
 */

const LOGIN_MAX = 10;
const LOGIN_WINDOW = 10 * 60 * 1000;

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

  const ip = clientIp(req);
  const rlKey = `login:${ip}:${username.trim().toLowerCase()}`;
  if (!rateLimit(rlKey, LOGIN_MAX, LOGIN_WINDOW)) {
    return NextResponse.json(
      { error: "Çok fazla başarısız deneme.10 dakika sonra tekrar deneyin." },
      { status: 429 },
    );
  }

  const operator = await authenticate(username, password);
  if (!operator) {
    return NextResponse.json(
      { error: "Kullanıcı adı veya şifre hatalı." },
      { status: 401 },
    );
  }

  const db = createServiceClient();
  const ua = req.headers.get("user-agent");

  // 2FA açık: oturum açma, yalnızca bekleyen istek ver.
  if (operator.twoFactor) {
    await setPending2FA(operator.sub);
    return NextResponse.json({ ok: true, twoFactor: true });
  }

  // Açık oturum kaydı (Güvenlik sayfası + Çevrimiçi Üyeler sekmesi) —
  // önce satırı oluşturup sid'yi cookie'ye gömüyoruz ki "oturumu kapat"
  // işlemi gerçekten iptal edebilsin.
  let sid: string | undefined;
  if (db && operator.sub !== "demo") {
    const { data, error } = await db
      .from("operator_sessions")
      .insert({
        operator_id: operator.sub,
        device: deviceLabel(ua),
        ip,
        user_agent: ua,
      })
      .select("id")
      .single();
    if (error) console.error("[auth] operator_session insert:", error);
    else sid = String(data.id);
  }

  try {
    await setSession({
      ...operator,
      sid,
      exp: Date.now() + 12 * 60 * 60 * 1000,
    });
  } catch (e) {
    console.error("[auth] setSession:", e);
    return NextResponse.json(
      { error: "Sunucu oturum yapılandırması eksik (AUTH_SECRET)." },
      { status: 500 },
    );
  }

  if (db && operator.sub !== "demo") {
    await db.from("activity_logs").insert({
      team: operator.team ?? "Admin",
      operator_id: operator.sub,
      operator: operator.username,
      action: "operator.login",
      summary: `${operator.username} panele giriş yaptı`,
      target: operator.username,
    });
  }

  return NextResponse.json({ ok: true, twoFactor: false });
}
