import { NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase";
import { getCurrentMember } from "@/lib/member-auth";

/**
 * POST /api/member/bonus — deneme bonusu, bonus kodu ve freespin talepleri.
 * body: { action: "trial" | "code" | "freespin", code?: string }
 */

interface Body {
  action?: "trial" | "code" | "freespin";
  code?: string;
}

const err = (error: string, status = 400) => NextResponse.json({ error }, { status });

export async function POST(req: Request) {
  const member = await getCurrentMember();
  if (!member) return err("Oturum bulunamadı.", 401);
  if (member.status !== "active") return err("Hesabınız aktif değil.", 403);

  let body: Body;
  try {
    body = await req.json();
  } catch {
    return err("Geçersiz istek.");
  }

  const db = createServiceClient();
  if (!db) return err("Sunucu yapılandırması eksik.", 500);

  /* ── Deneme bonusu (tek seferlik) ─────────────────────────── */
  if (body.action === "trial") {
    const { data: existing } = await db
      .from("bonus_grants")
      .select("id")
      .eq("member_id", member.id)
      .eq("source", "trial")
      .limit(1);

    if (existing && existing.length > 0) {
      return err("Deneme bonusunuzu zaten kullandınız.", 409);
    }

    const { error } = await db.from("bonus_grants").insert({
      member_id: member.id,
      source: "trial",
      granted_amount: 100,
      balance: 100,
      status: "active",
    });
    if (error) {
      console.error("[bonus] trial insert:", error);
      return err("Deneme bonusu tanımlanamadı, tekrar deneyin.", 500);
    }
    return NextResponse.json({ ok: true, message: "₺100 deneme bonusu hesabınıza tanımlandı." });
  }

  /* ── Bonus kodu ───────────────────────────────────────────── */
  if (body.action === "code") {
    const code = (body.code ?? "").trim();
    if (!code) return err("Bonus kodu girin.");

    const { data: promo } = await db
      .from("promotions")
      .select("id, title, active")
      .eq("active", true)
      .or(`title.ilike.%${code}%,slug.eq.${code.toLowerCase()}`)
      .maybeSingle();

    if (!promo) return err("Geçersiz veya süresi dolmuş bonus kodu.", 404);

    const { error } = await db.from("bonus_grants").insert({
      member_id: member.id,
      promotion_id: promo.id,
      source: "promotion",
      granted_amount: 500,
      balance: 500,
      status: "active",
    });
    if (error) {
      console.error("[bonus] code insert:", error);
      return err("Bonus tanımlanamadı, tekrar deneyin.", 500);
    }
    return NextResponse.json({ ok: true, message: `${promo.title} bonusu hesabınıza tanımlandı.` });
  }

  /* ── Freespin ─────────────────────────────────────────────── */
  if (body.action === "freespin") {
    const { data: existing } = await db
      .from("bonus_grants")
      .select("id")
      .eq("member_id", member.id)
      .eq("source", "code")
      .eq("status", "active")
      .limit(1);

    if (existing && existing.length > 0) {
      return err("Zaten aktif freespin paketiniz var.", 409);
    }

    const { error } = await db.from("bonus_grants").insert({
      member_id: member.id,
      source: "code",
      granted_amount: 0,
      balance: 0,
      status: "active",
    });
    if (error) {
      console.error("[bonus] freespin insert:", error);
      return err("Freespin tanımlanamadı, tekrar deneyin.", 500);
    }
    return NextResponse.json({ ok: true, message: "50 freespin hesabınıza eklendi." });
  }

  return err("Geçersiz işlem.");
}
