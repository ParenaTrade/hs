import { NextResponse } from "next/server";
import { getSession, hasRole } from "@/lib/auth";
import { createServiceClient } from "@/lib/supabase";

/**
 * POST /api/admin/support — Destek talebi işlemleri.
 * body:
 *   { action: "reply",  ticketId, message }  → üyeye yanıt yazar, durumu waiting yapar
 *   { action: "close",  ticketId }           → talebi kapatır
 * 401: oturum yok. 404: talep yok.
 */

interface Body {
  action?: "reply" | "close";
  ticketId?: string;
  message?: string;
}

const err = (error: string, status = 400) => NextResponse.json({ error }, { status });

export async function POST(req: Request) {
  const session = await getSession();
  if (!session) return err("Oturum bulunamadı.", 401);
  // Destek talepleri: yalnızca Süper Admin / Canlı Destek
  if (!hasRole(session, ["admin", "support"])) return err("Bu işlem için yetkiniz yok.", 403);

  let body: Body;
  try {
    body = await req.json();
  } catch {
    return err("Geçersiz istek.");
  }

  const db = createServiceClient();
  if (!db) return err("Veritabanı yapılandırması yok.", 503);
  if (!body.ticketId) return err("Talep kimliği eksik.");

  /* ── Yanıt gönder ──────────────────────────────────────────── */
  if (body.action === "reply") {
    const message = (body.message ?? "").trim();
    if (message.length < 2) return err("Yanıt metni çok kısa.");

    const { data: ticket, error: tErr } = await db
      .from("support_tickets")
      .select("id, status")
      .eq("id", body.ticketId)
      .maybeSingle();
    if (tErr) return err(tErr.message, 500);
    if (!ticket) return err("Talep bulunamadı.", 404);

    const { error: mErr } = await db.from("support_messages").insert({
      ticket_id: ticket.id,
      sender: "operator",
      sender_name: session.username,
      body: message,
    });
    if (mErr) return err(mErr.message, 500);

    // Üye mesajları okundu say + durumu "üyenin yanıtı bekleniyor" yap.
    await db
      .from("support_messages")
      .update({ read_at: new Date().toISOString() })
      .eq("ticket_id", ticket.id)
      .eq("sender", "member")
      .is("read_at", null);

    const { error: uErr } = await db
      .from("support_tickets")
      .update({ status: "waiting", updated_at: new Date().toISOString() })
      .eq("id", ticket.id);
    if (uErr) return err(uErr.message, 500);

    await db.from("activity_logs").insert({
      team: session.team ?? "Admin",
      operator: session.username,
      action: "support.reply",
      summary: `${session.username} destek talebine yanıt verdi`,
      target: String(ticket.id),
    });

    return NextResponse.json({ ok: true, message: "Yanıt üye talebine işlendi." });
  }

  /* ── Talebi kapat ──────────────────────────────────────────── */
  if (body.action === "close") {
    const { data: ticket, error: tErr } = await db
      .from("support_tickets")
      .select("id")
      .eq("id", body.ticketId)
      .maybeSingle();
    if (tErr) return err(tErr.message, 500);
    if (!ticket) return err("Talep bulunamadı.", 404);

    const { error: uErr } = await db
      .from("support_tickets")
      .update({ status: "closed", updated_at: new Date().toISOString() })
      .eq("id", body.ticketId);
    if (uErr) return err(uErr.message, 500);

    await db.from("activity_logs").insert({
      team: session.team ?? "Admin",
      operator: session.username,
      action: "support.close",
      summary: `${session.username} destek talebini kapattı`,
      target: body.ticketId,
    });

    return NextResponse.json({ ok: true, message: "Talep kapatıldı." });
  }

  return err("Geçersiz işlem.");
}
