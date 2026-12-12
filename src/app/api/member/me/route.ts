import { NextResponse } from "next/server";
import { getCurrentMember } from "@/lib/member-auth";

/**
 * GET /api/member/me — oturumdaki oyuncunun profilini döndürür.
 * 401: oturum yok. Panel ve üst bar buna göre davranır.
 */
export async function GET() {
  const member = await getCurrentMember();
  if (!member) return NextResponse.json({ error: "Oturum bulunamadı." }, { status: 401 });

  // members tablosunun tüm sütunları (password_hash hariç) — panel "Profilim"
  // sekmesinde üye hesap bilgileri olarak gösterilir.
  const publicFields = {
    id: member.id,
    username: member.username,
    email: member.email,
    phone: member.phone,
    firstName: member.first_name,
    lastName: member.last_name,
    city: member.city,
    birthDate: member.birth_date,
    gender: member.gender,
    country: member.country,
    tckn: member.tckn ? String(member.tckn).replace(/^(\d{3})\d{6}(\d{2})$/, "$1******$2") : null,
    promoCode: member.promo_code,
    balance: Number(member.balance ?? 0),
    vipCode: member.vip_code,
    referralOf: member.referral_of ?? null,
    status: member.status,
    verification: member.verification,
    locale: member.locale ?? "tr",
    notes: member.notes ?? null,
    tags: Array.isArray(member.tags) ? member.tags : [],
    restrictions:
      member.restrictions && typeof member.restrictions === "object" ? member.restrictions : {},
    isOnline: Boolean(member.is_online),
    phoneVerified: member.phone_verified,
    phoneVerifiedAt: member.phone_verified_at ?? null,
    lastLoginAt: member.last_login_at ?? null,
    createdAt: member.created_at,
    updatedAt: member.updated_at,
  };

  return NextResponse.json({ ok: true, member: publicFields });
}
