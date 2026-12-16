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

/**
 * Eşzamanlı çift talep koruması: insert sonrası kazanan satır belirlenir.
 * En eski granted_at kazanır (eşitlikte id); kaybeden kendi satırını siler
 * → aynı kaynak için her zaman tek grant kalır (double-click / paralel istek).
 */
async function claimExclusive(
  db: NonNullable<ReturnType<typeof createServiceClient>>,
  member: string,
  scope: {
    source: string;
    promotion_id?: string | null;
    bonus_code_id?: string | null;
    status?: string;
  },
  row: Record<string, unknown>,
): Promise<{ state: "ok" | "duplicate" | "error"; message?: string }> {
  const { data: inserted, error } = await db
    .from("bonus_grants")
    .insert(row)
    .select("id, granted_at")
    .single();
  if (error || !inserted) {
    console.error("[bonus] grant insert:", error);
    return { state: "error", message: "Bonus tanımlanamadı, tekrar deneyin." };
  }

  let q = db
    .from("bonus_grants")
    .select("id, granted_at")
    .eq("member_id", member)
    .eq("source", scope.source)
    .order("granted_at", { ascending: true })
    .order("id", { ascending: true })
    .limit(50);
  if (scope.status) q = q.eq("status", scope.status);
  if (scope.bonus_code_id) q = q.eq("bonus_code_id", scope.bonus_code_id);
  else if (scope.promotion_id) q = q.eq("promotion_id", scope.promotion_id);

  const { data: rows } = await q;
  const winner = rows?.[0];
  if (winner && winner.id !== inserted.id) {
    await db.from("bonus_grants").delete().eq("id", inserted.id);
    return { state: "duplicate" };
  }
  return { state: "ok" };
}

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

    const claim = await claimExclusive(
      db,
      member.id,
      { source: "trial" },
      {
        member_id: member.id,
        source: "trial",
        granted_amount: 100,
        balance: 100,
        status: "active",
      },
    );
    if (claim.state === "duplicate") return err("Deneme bonusunuzu zaten kullandınız.", 409);
    if (claim.state === "error") return err(claim.message ?? "Deneme bonusu tanımlanamadı.", 500);
    return NextResponse.json({ ok: true, message: "₺100 deneme bonusu hesabınıza tanımlandı." });
  }

  /* ── Bonus kodu ───────────────────────────────────────────── */
  if (body.action === "code") {
    const code = (body.code ?? "").trim();
    if (!code) return err("Bonus kodu girin.");

    // 1) bonus_codes tablosu (aktif kod)
    const { data: bc } = await db
      .from("bonus_codes")
      .select("id, name, promotion_id, bonus_amount, active")
      .eq("active", true)
      .ilike("code", code)
      .maybeSingle();

    // 2) promotions tablosu (kod = promotions.code)
    let promotionId: string | null = null;
    let bonusCodeId: string | null = null;
    let title = "";
    let amount = 500;

    if (bc) {
      bonusCodeId = bc.id;
      promotionId = bc.promotion_id ?? null;
      title = bc.name ?? "Bonus";
      amount = Number(bc.bonus_amount ?? 500);
    } else {
      const { data: promo } = await db
        .from("promotions")
        .select("id, name, active")
        .eq("active", true)
        .ilike("code", code)
        .maybeSingle();
      if (promo) {
        promotionId = promo.id;
        title = promo.name ?? "Bonus";
      }
    }

    if (!bonusCodeId && !promotionId) {
      return err("Geçersiz bonus kodu. Kodu kontrol edip tekrar deneyin.", 404);
    }

    // Aynı kod / promosyon ikinci kez kullanılamaz
    let usedQ = db
      .from("bonus_grants")
      .select("id")
      .eq("member_id", member.id)
      .eq("source", "promotion")
      .limit(1);
    if (bonusCodeId) usedQ = usedQ.eq("bonus_code_id", bonusCodeId);
    else if (promotionId) usedQ = usedQ.eq("promotion_id", promotionId);
    const { data: used } = await usedQ;
    if (used && used.length > 0) {
      return err("Bu bonus kodunu zaten kullandınız.", 409);
    }

    const claim = await claimExclusive(
      db,
      member.id,
      { source: "promotion", promotion_id: promotionId, bonus_code_id: bonusCodeId },
      {
        member_id: member.id,
        promotion_id: promotionId,
        bonus_code_id: bonusCodeId,
        source: "promotion",
        granted_amount: amount,
        balance: amount,
        status: "active",
      },
    );
    if (claim.state === "duplicate") return err("Bu bonus kodunu zaten kullandınız.", 409);
    if (claim.state === "error") return err(claim.message ?? "Bonus tanımlanamadı.", 500);
    return NextResponse.json({ ok: true, message: `${title} bonusu hesabınıza tanımlandı.` });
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

    const claim = await claimExclusive(
      db,
      member.id,
      { source: "code", status: "active" },
      {
        member_id: member.id,
        source: "code",
        granted_amount: 0,
        balance: 0,
        status: "active",
      },
    );
    if (claim.state === "duplicate") return err("Zaten aktif freespin paketiniz var.", 409);
    if (claim.state === "error") return err(claim.message ?? "Freespin tanımlanamadı.", 500);
    return NextResponse.json({ ok: true, message: "50 freespin hesabınıza eklendi." });
  }

  return err("Geçersiz işlem.");
}

/** GET /api/member/bonus — aktif bonus/freespin kayıtları */
export async function GET() {
  const member = await getCurrentMember();
  if (!member) return err("Oturum bulunamadı.", 401);

  const db = createServiceClient();
  if (!db) return err("Sunucu yapılandırması eksik.", 500);

  const { data, error } = await db
    .from("bonus_grants")
    .select(
      "id, source, granted_amount, balance, turns_used, status, granted_at, promotion_id, bonus_code_id"
    )
    .eq("member_id", member.id)
    .order("granted_at", { ascending: false })
    .limit(20);

  if (error) {
    console.error("[bonus] list error:", error);
    return err("Bonus listesi alınamadı.", 500);
  }

  const grants = (data ?? []).map((g) => ({
    id: g.id,
    source: g.source,
    amount: Number(g.granted_amount ?? 0),
    balance: Number(g.balance ?? 0),
    turnsUsed: Number(g.turns_used ?? 0),
    status: g.status,
    grantedAt: g.granted_at,
  }));

  const total = grants
    .filter((g) => g.status === "active")
    .reduce((sum, g) => sum + g.balance, 0);

  return NextResponse.json({ ok: true, grants, total });
}
