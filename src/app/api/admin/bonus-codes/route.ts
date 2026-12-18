import { NextResponse } from "next/server";
import { getSession, hasRole } from "@/lib/auth";
import { createServiceClient } from "@/lib/supabase";
import { writeError } from "@/lib/write-error";

/**
 * POST /api/admin/bonus-codes — Bonus kodu CRUD (gerçek kayıt).
 * body:
 *   { action: "create", code, bonus_name, type, max_claims?, starts_at, ends_at }
 *   { action: "update", id, ...aynı alanlar, active? }
 *   { action: "delete", id }
 * type: Tekil | Çoklu | Sınırsız  →  claim_type: single | many | unlimited
 */

interface Body {
  action?: "create" | "update" | "delete";
  id?: string;
  code?: string;
  bonus_name?: string;
  type?: string;
  max_claims?: number | null;
  starts_at?: string;
  ends_at?: string;
  active?: boolean;
}

const err = (error: string, status = 400) => NextResponse.json({ error }, { status });

const CLAIM_TYPES: Record<string, string> = { Tekil: "single", Çoklu: "many", Sınırsız: "unlimited" };
const CLAIM_LABELS: Record<string, string> = { single: "Tekil", many: "Çoklu", unlimited: "Sınırsız" };

export async function POST(req: Request) {
  const session = await getSession();
  if (!session) return err("Oturum bulunamadı.", 401);
  if (!hasRole(session, ["admin", "marketing"])) return err("Bu işlem için yetkiniz yok.", 403);

  let body: Body;
  try {
    body = await req.json();
  } catch {
    return err("Geçersiz istek.");
  }

  const db = createServiceClient();
  if (!db) return err("Veritabanı yapılandırması yok.", 503);

  const log = (action: string, summary: string, target: string) =>
    db.from("activity_logs").insert({
      team: session.team ?? "Admin",
      operator: session.username,
      action,
      summary,
      target,
    });

  /* ── Sil ───────────────────────────────────────────────────── */
  if (body.action === "delete") {
    if (!body.id) return err("Kod kimliği eksik.");
    const { data: before, error: fErr } = await db
      .from("bonus_codes")
      .select("id, code")
      .eq("id", body.id)
      .maybeSingle();
    if (fErr) return err(fErr.message, 500);
    if (!before) return err("Bonus kodu bulunamadı.", 404);

    // Kullanılmış kod silinemez — geçmiş kayıtlar korunur
    const { count } = await db
      .from("bonus_grants")
      .select("id", { count: "exact", head: true })
      .eq("bonus_code_id", body.id);
    if ((count ?? 0) > 0)
      return err("Bu kod üyeler tarafından kullanılmış — silinemez, pasife alınabilir.", 409);

    const { error } = await db.from("bonus_codes").delete().eq("id", body.id);
    if (error) return writeError(error);

    await log("bonus_code.delete", `${session.username} bonus kodunu sildi: ${before.code}`, before.code);
    return NextResponse.json({ ok: true, message: `“${before.code}” silindi.` });
  }

  /* ── Oluştur / Güncelle ────────────────────────────────────── */
  const code = String(body.code ?? "").trim().toUpperCase();
  if (!/^[A-Z0-9-]{4,}$/.test(code)) return err("Kod en az 4 karakter; büyük harf, rakam ve tire olmalı.");

  const bonus_name = String(body.bonus_name ?? "").trim();
  if (bonus_name.length < 2) return err("Bağlı bonus adı girin.");

  const claimType = CLAIM_TYPES[String(body.type ?? "")];
  if (!claimType) return err("Geçersiz kod türü.");

  const maxClaimsRaw = Number(body.max_claims ?? 0);
  const maxClaims = claimType === "unlimited" ? null : maxClaimsRaw;
  if (claimType !== "unlimited" && (!Number.isFinite(maxClaimsRaw) || maxClaimsRaw < 1))
    return err("Bu tür için maks. kullanım zorunludur (en az 1).");

  const startsAt = body.starts_at ? new Date(body.starts_at) : null;
  const endsAt = body.ends_at ? new Date(body.ends_at) : null;
  if (!startsAt || Number.isNaN(startsAt.getTime())) return err("Başlangıç tarihi zorunlu.");
  if (!endsAt || Number.isNaN(endsAt.getTime())) return err("Bitiş tarihi zorunlu.");
  if (endsAt.getTime() <= startsAt.getTime())
    return err("Bitiş tarihi başlangıçtan sonra olmalıdır.");

  const payload = {
    code,
    name: bonus_name,
    claim_type: claimType,
    max_claims: maxClaims,
    starts_at: startsAt.toISOString(),
    ends_at: endsAt.toISOString(),
    created_by: session.username,
  };

  if (body.action === "update") {
    if (!body.id) return err("Kod kimliği eksik.");
    const patch: Record<string, unknown> = { ...payload };
    if (typeof body.active === "boolean") patch.active = body.active;

    const { data, error } = await db
      .from("bonus_codes")
      .update(patch)
      .eq("id", body.id)
      .select("id, code")
      .maybeSingle();
    if (error) {
      if (error.code === "23505") return err("Bu kod zaten kullanılıyor.", 409);
      return writeError(error);
    }
    if (!data) return err("Bonus kodu bulunamadı.", 404);

    await log(
      "bonus_code.update",
      `${session.username} bonus kodunu güncelledi: ${data.code} (${CLAIM_LABELS[claimType]}, ${maxClaims ?? "sınırsız"} kullanım)`,
      data.code,
    );
    return NextResponse.json({ ok: true, message: `“${data.code}” güncellendi.` });
  }

  if (body.action !== "create") return err("Geçersiz işlem.");

  const { data, error } = await db
    .from("bonus_codes")
    .insert(payload)
    .select("id, code")
    .maybeSingle();
  if (error) {
    if (error.code === "23505") return err("Bu kod zaten kayıtlı.", 409);
    return writeError(error);
  }
  if (!data) return err("Kod oluşturulamadı.", 500);

  await log(
    "bonus_code.create",
    `${session.username} yeni bonus kodu oluşturdu: ${data.code} (${CLAIM_LABELS[claimType]})`,
    data.code,
  );
  return NextResponse.json({ ok: true, message: `“${data.code}” kodu oluşturuldu.`, id: data.id });
}
