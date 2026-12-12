import { NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase";
import {
  generateSmsCode,
  hashMemberPassword,
  isValidTckn,
  isValidTrPhone,
  normalizePhone,
} from "@/lib/member-auth";

/**
 * POST /api/member/register — Betkom tarzı 2 adımlı üyelik.
 * Adım 1 (kullanıcı adı, e-posta, şifre, +18, şartlar) +
 * Adım 2 (ad, soyad, şehir, doğum tarihi, promosyon kodu, telefon, TCKN, cinsiyet, ülke)
 * birlikte gönderilir. Üye `phone_verified=false` olarak oluşturulur,
 * SMS doğrulama kodu `verification_codes` tablosuna yazılır.
 */

interface RegisterBody {
  username?: string;
  email?: string;
  password?: string;
  password2?: string;
  acceptTerms?: boolean;
  adult?: boolean;
  firstName?: string;
  lastName?: string;
  city?: string;
  birthDate?: string; // YYYY-MM-DD
  promoCode?: string;
  phone?: string;
  tckn?: string;
  gender?: string; // male | female | other
  country?: string;
}

const err = (error: string, status = 400) => NextResponse.json({ error }, { status });

export async function POST(req: Request) {
  let body: RegisterBody;
  try {
    body = await req.json();
  } catch {
    return err("Geçersiz istek.");
  }

  const username = (body.username ?? "").trim();
  const email = (body.email ?? "").trim().toLowerCase();
  const password = body.password ?? "";
  const password2 = body.password2 ?? "";
  const firstName = (body.firstName ?? "").trim();
  const lastName = (body.lastName ?? "").trim();
  const city = (body.city ?? "").trim();
  const birthDate = (body.birthDate ?? "").trim();
  const promoCode = (body.promoCode ?? "").trim();
  const tckn = (body.tckn ?? "").replace(/\D/g, "");
  const gender = body.gender ?? "";
  const country = (body.country ?? "Turkey").trim();
  const phone = normalizePhone(body.phone ?? "");

  // ── Adım 1 doğrulamaları ────────────────────────────────────────
  if (username.length < 3) return err("Kullanıcı adı en az 3 karakter olmalı.");
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return err("Geçerli bir e-posta girin.");
  if (password.length < 6) return err("Şifre en az 6 karakter olmalı.");
  if (password !== password2) return err("Şifreler eşleşmiyor.");
  if (!body.adult) return err("18 yaşından büyük olduğunuzu onaylamanız gerekir.");
  if (!body.acceptTerms) return err("Kullanım Şartları ve Gizlilik Politikası'nı kabul etmelisiniz.");

  // ── Adım 2 doğrulamaları ────────────────────────────────────────
  if (firstName.length < 2) return err("Ad zorunludur.");
  if (lastName.length < 2) return err("Soyad zorunludur.");
  if (!city) return err("Şehir zorunludur.");
  if (!birthDate || !/^\d{4}-\d{2}-\d{2}$/.test(birthDate)) return err("Geçerli bir doğum tarihi girin.");
  if (!isValidTrPhone(body.phone ?? "")) return err("Geçerli bir cep telefonu girin (05xx xxx xx xx).");
  if (!isValidTckn(tckn)) return err("T.C. kimlik numarası geçersiz.");
  if (!["male", "female", "other"].includes(gender)) return err("Cinsiyet seçin.");
  if (!country) return err("Ülke zorunludur.");

  // 18 yaş kontrolü
  const born = new Date(birthDate + "T00:00:00");
  if (Number.isNaN(born.getTime())) return err("Doğum tarihi geçersiz.");
  const today = new Date();
  let age = today.getFullYear() - born.getFullYear();
  const m = today.getMonth() - born.getMonth();
  if (m < 0 || (m === 0 && today.getDate() < born.getDate())) age--;
  if (age < 18) return err("Kayıt için 18 yaşından büyük olmalısınız.");
  if (age > 120) return err("Doğum tarihi geçersiz.");

  const db = createServiceClient();
  if (!db) return err("Sunucu yapılandırması eksik.", 500);

  // ── Çakışma kontrolü ────────────────────────────────────────────
  const { data: existing } = await db
    .from("members")
    .select("id, username, email, phone")
    .or(`username.eq.${username},email.eq.${email},phone.eq.${phone}`)
    .limit(1);

  if (existing && existing.length > 0) {
    const row = existing[0];
    if (row.username === username) return err("Bu kullanıcı adı zaten kullanılıyor.", 409);
    if (row.email === email) return err("Bu e-posta adresi zaten kayıtlı.", 409);
    if (row.phone === phone) return err("Bu telefon numarası zaten kayıtlı.", 409);
  }

  // ── Üye oluştur ─────────────────────────────────────────────────
  const { data: created, error: insertError } = await db
    .from("members")
    .insert({
      username,
      email,
      phone,
      tckn,
      first_name: firstName,
      last_name: lastName,
      city,
      birth_date: birthDate,
      gender,
      country,
      promo_code: promoCode || null,
      password_hash: hashMemberPassword(password),
      status: "active",
      verification: "unverified",
      phone_verified: false,
      balance: 0,
      locale: "tr",
      tags: ["Yeni Üye"],
      is_online: false,
    })
    .select("id, username")
    .single();

  if (insertError || !created) {
    const msg = insertError?.message ?? "";
    if (msg.includes("username")) return err("Bu kullanıcı adı zaten kullanılıyor.", 409);
    if (msg.includes("email")) return err("Bu e-posta adresi zaten kayıtlı.", 409);
    if (msg.includes("phone")) return err("Bu telefon numarası zaten kayıtlı.", 409);
    console.error("[register] insert error:", insertError);
    // Tanı için Postgres/PostgREST kodu döndür (sır veya ham veri yok).
    return NextResponse.json(
      { error: "Kayıt oluşturulamadı, tekrar deneyin.", code: insertError?.code ?? "unknown" },
      { status: 500 },
    );
  }

  // ── SMS doğrulama kodu üret ─────────────────────────────────────
  const code = generateSmsCode();
  const { error: codeError } = await db.from("verification_codes").insert({
    member_id: created.id,
    contact: phone,
    code,
    purpose: "phone_verify",
    used: false,
    expires_at: new Date(Date.now() + 5 * 60 * 1000).toISOString(), // 5 dakika
  });

  if (codeError) {
    console.error("[register] code insert error:", codeError);
    // Kod yazımı başarısız olsa da üyelik oluştu; istemci tekrar gönder butonuyla deneyebilir.
  }

  // Aktivasyon bekleme durumu: istemci 3. adıma (telefon doğrulama) geçer.
  return NextResponse.json({
    ok: true,
    memberId: created.id,
    username: created.username,
    phone,
    // Demo/yerel ortamda SMS sağlayıcı yok — kodu istemciye döndürüyoruz.
    // Canlıya geçerken bu alan kaldırılmalı, gerçek SMS gönderilmelidir.
    devCode: code,
    next: "verify-phone",
  });
}
