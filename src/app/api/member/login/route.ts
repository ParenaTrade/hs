import { NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase";
import {
  normalizePhone,
  setMemberSession,
  verifyMemberPassword,
} from "@/lib/member-auth";

/**
 * POST /api/member/login — oyuncu girişi.
 * Kullanıcı adı, e-posta veya telefon kabul edilir.
 * body: { identifier, password }
 */

interface Body {
  identifier?: string;
  password?: string;
}

const err = (error: string, status = 400) => NextResponse.json({ error }, { status });

export async function POST(req: Request) {
  let body: Body;
  try {
    body = await req.json();
  } catch {
    return err("Geçersiz istek.");
  }

  const identifier = (body.identifier ?? "").trim().toLowerCase();
  const password = body.password ?? "";
  if (!identifier) return err("Kullanıcı adı, e-posta veya telefon zorunludur.");
  if (!password) return err("Şifre zorunludur.");

  const db = createServiceClient();
  if (!db) return err("Sunucu yapılandırması eksik.", 500);

  const phone = normalizePhone(identifier);
  const orParts = [`username.eq.${identifier}`, `email.eq.${identifier}`];
  if (/^05\d{9}$/.test(phone)) orParts.push(`phone.eq.${phone}`);

  const { data: member, error: findError } = await db
    .from("members")
    .select("id, username, password_hash, status, phone_verified, verification")
    .or(orParts.join(","))
    .maybeSingle();

  if (findError) {
    // Anahtar/URL hatalıysa sessizce 401 vermek yanıltıcı olur.
    console.error("[login] select error:", findError);
    return NextResponse.json(
      { error: "Giriş sırasında sunucu hatası oluştu.", code: findError.code ?? "unknown" },
      { status: 500 },
    );
  }

  if (!member || !verifyMemberPassword(password, member.password_hash)) {
    return err("Kullanıcı adı veya şifre hatalı.", 401);
  }
  if (member.status === "suspended") return err("Hesabınız askıya alınmış.", 403);
  if (member.status === "deleted") return err("Kullanıcı adı veya şifre hatalı.", 401);

  // Son giriş bilgisi panelde görünür — güncelleme tamamlanmadan yanıt vermeyelim.
  const { error: loginErr } = await db
    .from("members")
    .update({ last_login_at: new Date().toISOString(), is_online: true })
    .eq("id", member.id);
  if (loginErr) console.error("[login] last_login_at:", loginErr);

  await setMemberSession({
    sub: member.id,
    username: member.username,
    exp: Date.now() + 30 * 24 * 60 * 60 * 1000, // 30 gün
  });

  return NextResponse.json({
    ok: true,
    username: member.username,
    phoneVerified: member.phone_verified,
    kyc: member.verification,
    // Telefon doğrulaması tamamlanmadıysa istemci önce 3. adıma yönlenir.
    next: member.phone_verified ? "panel" : "verify-phone",
  });
}
