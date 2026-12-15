import { NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase";
import { getCurrentMember } from "@/lib/member-auth";

/**
 * GET /api/member/notifications — oyuncunun bildirimleri (member_notifications).
 * Admin panelinden "Bildirim Gönder" (toplu/üye) ile yazılan satırlar burada listelenir.
 */

const err = (error: string, status = 400) => NextResponse.json({ error }, { status });

const CHANNEL_TR: Record<string, string> = { push: "Bildirim", mail: "E-posta" };

export async function GET() {
  const member = await getCurrentMember();
  if (!member) return err("Oturum bulunamadı.", 401);

  const db = createServiceClient();
  if (!db) return err("Sunucu yapılandırması eksik.", 500);

  const { data, error } = await db
    .from("member_notifications")
    .select("id, channel, subject, body, status, created_at")
    .eq("member_id", member.id)
    .order("created_at", { ascending: false })
    .limit(30);

  if (error) {
    console.error("[notif] list:", error);
    return err("Bildirimler yüklenemedi, tekrar deneyin.", 500);
  }

  const notifications = (data ?? []).map((n) => ({
    id: n.id,
    channel: CHANNEL_TR[n.channel] ?? n.channel,
    subject: n.subject ?? "",
    body: n.body,
    status: n.status,
    createdAt: n.created_at,
  }));

  return NextResponse.json({ ok: true, notifications });
}
