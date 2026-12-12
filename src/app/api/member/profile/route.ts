import { NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase";
import { getCurrentMember } from "@/lib/member-auth";

/**
 * PATCH /api/member/profile — oyuncu profil alanlarını günceller.
 * Güvenlik nedeniyle değiştirilemez: username, tckn, birth_date, status, balance.
 */

interface Body {
  firstName?: string;
  lastName?: string;
  email?: string;
  phone?: string;
  city?: string;
  country?: string;
}

const err = (error: string, status = 400) => NextResponse.json({ error }, { status });

export async function PATCH(req: Request) {
  const member = await getCurrentMember();
  if (!member) return err("Oturum bulunamadı.", 401);

  let body: Body;
  try {
    body = await req.json();
  } catch {
    return err("Geçersiz istek.");
  }

  const firstName = (body.firstName ?? "").trim();
  const lastName = (body.lastName ?? "").trim();
  const email = (body.email ?? "").trim().toLowerCase();
  const phone = (body.phone ?? "").trim();
  const city = (body.city ?? "").trim();
  const country = (body.country ?? "").trim();

  if (firstName.length < 2) return err("Ad en az 2 karakter olmalı.");
  if (lastName.length < 2) return err("Soyad en az 2 karakter olmalı.");
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return err("Geçerli bir e-posta girin.");

  const db = createServiceClient();
  if (!db) return err("Sunucu yapılandırması eksik.", 500);

  // E-posta çakışması (kendi kaydı hariç)
  if (email) {
    const { data: clash } = await db
      .from("members")
      .select("id")
      .eq("email", email)
      .neq("id", member.id)
      .limit(1);
    if (clash && clash.length > 0) return err("Bu e-posta adresi başka bir hesapta kullanılıyor.", 409);
  }

  const { error } = await db
    .from("members")
    .update({
      first_name: firstName,
      last_name: lastName,
      email: email || null,
      phone: phone || null,
      city: city || null,
      country: country || null,
    })
    .eq("id", member.id);

  if (error) {
    console.error("[profile] update:", error);
    if (error.message?.includes("phone")) return err("Bu telefon numarası başka bir hesapta kayıtlı.", 409);
    return err("Profil güncellenemedi, tekrar deneyin.", 500);
  }

  return NextResponse.json({ ok: true, message: "Profiliniz güncellendi." });
}
