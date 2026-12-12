import { NextResponse } from "next/server";
import { getCurrentMember } from "@/lib/member-auth";

/**
 * GET /api/member/me — oturumdaki oyuncunun profilini döndürür.
 * 401: oturum yok. Panel ve üst bar buna göre davranır.
 */
export async function GET() {
  const member = await getCurrentMember();
  if (!member) return NextResponse.json({ error: "Oturum bulunamadı." }, { status: 401 });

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
    status: member.status,
    verification: member.verification,
    phoneVerified: member.phone_verified,
    createdAt: member.created_at,
    locale: member.locale,
  };

  return NextResponse.json({ ok: true, member: publicFields });
}
