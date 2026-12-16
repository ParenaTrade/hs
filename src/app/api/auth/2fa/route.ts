import { NextResponse } from "next/server";
import {
  clearPending2FA,
  clientIp,
  consumePending2FA,
  deviceLabel,
  getPending2FA,
  setSession,
} from "@/lib/auth";
import { createServiceClient } from "@/lib/supabase";
import { rateLimit } from "@/lib/rate-limit";
import { verifyTotp } from "@/lib/totp";

/**
 * POST /api/auth/2fa — girişin ikinci adımı (TOTP kodu).
 * - /api/auth/login doğru şifreyle "backoffice-2fa" bekleyen cookie'si
 *   bırakmıştı; burada kod doğrulanınca gerçek oturum açılır.
 * - IP başına5 deneme /5 dakika.
 */

const MAX_ATTEMPTS = 5;
const WINDOW = 5 * 60 * 1000;

export async function POST(req: Request) {
  let body: { code?: string };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Geçersiz istek." }, { status: 400 });
  }

  const ip = clientIp(req);
  if (!rateLimit(`2fa:${ip}`, MAX_ATTEMPTS, WINDOW)) {
    return NextResponse.json(
      { error: "Çok fazla deneme.5 dakika sonra tekrar deneyin." },
      { status: 429 },
    );
  }

  const pending = await getPending2FA();
  if (!pending) {
    return NextResponse.json(
      { error: "Doğrulama oturumu bulunamadı veya süresi doldu. Tekrar giriş yapın." },
      { status: 401 },
    );
  }

  const code = (body.code ?? "").replace(/\D/g, "");
  if (code.length !== 6) {
    return NextResponse.json({ error: "6 haneli doğrulama kodu girin." }, { status: 400 });
  }

  const db = createServiceClient();
  if (!db) {
    return NextResponse.json({ error: "Sunucu yapılandırması eksik." }, { status: 500 });
  }

  const { data: op } = await db
    .from("operators")
    .select("id, username, role, team, totp_secret, totp_enabled, active")
    .eq("id", pending.sub)
    .maybeSingle();

  if (!op || !op.active || !op.totp_enabled || !op.totp_secret) {
    await clearPending2FA();
    return NextResponse.json(
      { error: "Hesap doğrulaması geçersiz. Tekrar giriş yapın." },
      { status: 401 },
    );
  }

  if (!verifyTotp(String(op.totp_secret), code)) {
    return NextResponse.json({ error: "Doğrulama kodu hatalı." }, { status: 401 });
  }

  // Kod doğru → token'ı tek kullanımlık tüket (yeniden oynatma engeli),
  // bekleyen cookie'yi kapat, gerçek oturumu aç.
  if (!consumePending2FA(pending.token)) {
    return NextResponse.json(
      { error: "Bu doğrulama oturumu zaten kullanıldı. Tekrar giriş yapın." },
      { status: 401 },
    );
  }
  await clearPending2FA();

  const ua = req.headers.get("user-agent");
  let sid: string | undefined;
  const { data: row, error } = await db
    .from("operator_sessions")
    .insert({
      operator_id: op.id,
      device: deviceLabel(ua),
      ip,
      user_agent: ua,
    })
    .select("id")
    .single();
  if (error) console.error("[auth] operator_session insert:", error);
  else sid = String(row.id);

  try {
    await setSession({
      sub: op.id,
      username: op.username,
      role: op.role,
      team: op.team,
      twoFactor: true,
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

  await db.from("activity_logs").insert({
    team: op.team ?? "Admin",
    operator_id: op.id,
    operator: op.username,
    action: "operator.login",
    summary: `${op.username} panele 2FA ile giriş yaptı`,
    target: op.username,
  });

  return NextResponse.json({ ok: true });
}
