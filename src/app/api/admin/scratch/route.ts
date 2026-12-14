import { NextResponse } from "next/server";
import { randomInt } from "crypto";
import { getSession } from "@/lib/auth";
import { createServiceClient } from "@/lib/supabase";

/**
 * POST /api/admin/scratch — Kazı kazan işlemleri.
 * body: { action: "grant-ticket", username, prizeKey }
 * scratch_tickets'a "manual" kaynaklı bilet üretir.
 */

interface Body {
  action?: "grant-ticket";
  username?: string;
  prizeKey?: string;
}

const err = (error: string, status = 400) => NextResponse.json({ error }, { status });

export async function POST(req: Request) {
  const session = await getSession();
  if (!session) return err("Oturum bulunamadı.", 401);

  let body: Body;
  try {
    body = await req.json();
  } catch {
    return err("Geçersiz istek.");
  }
  if (body.action !== "grant-ticket") return err("Geçersiz işlem.");

  const handle = (body.username ?? "").replace(/^@/, "").trim();
  if (handle.length < 3) return err("Geçerli bir üye kullanıcı adı girin.");

  const db = createServiceClient();
  if (!db) return err("Veritabanı yapılandırması yok.", 503);

  const { data: member, error: mErr } = await db
    .from("members")
    .select("id, username")
    .ilike("username", handle)
    .maybeSingle();
  if (mErr) return err(mErr.message, 500);
  if (!member) return err(`@${handle} adında üye bulunamadı.`, 404);

  const { data: prize, error: pErr } = await db
    .from("scratch_prizes")
    .select("id, label, prize_key")
    .eq("prize_key", body.prizeKey ?? "")
    .maybeSingle();
  if (pErr) return err(pErr.message, 500);
  if (!prize) return err("Ödül bulunamadı.", 404);

  const serial = `GB-${randomInt(1000000, 9999999)}`;
  const { error: iErr } = await db.from("scratch_tickets").insert({
    serial,
    member_id: member.id,
    prize_id: prize.id,
    status: "pending",
    source: "manual",
  });
  if (iErr) return err(iErr.message, 500);

  await db.from("activity_logs").insert({
    team: session.team ?? "Admin",
    operator: session.username,
    action: "scratch.grant",
    summary: `${session.username} @${member.username} üyesine "${prize.label}" bileti verdi (${serial})`,
    target: member.id,
  });

  return NextResponse.json({
    ok: true,
    message: `@${member.username} üyesine "${prize.label}" bileti verildi (${serial}).`,
    serial,
  });
}
