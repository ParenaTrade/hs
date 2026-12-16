import { NextResponse } from "next/server";
import { getSession, hasRole } from "@/lib/auth";
import { getSetting } from "@/lib/data/settings";
import { sendMail, type SmtpConfig } from "@/lib/mail";
import { createServiceClient } from "@/lib/supabase";

/**
 * POST /api/admin/affiliate — Ortaklık işlemleri.
 * body: { action: "invite", email, level, commission, note }
 * Gerçek SMTP ile davet gönderir (mail-settings yapılandırması gerekir).
 */

interface Body {
  action?: "invite";
  email?: string;
  level?: string;
  commission?: string;
  note?: string;
}

const err = (error: string, status = 400) => NextResponse.json({ error }, { status });

export async function POST(req: Request) {
  const session = await getSession();
  if (!session) return err("Oturum bulunamadı.", 401);
  // Bayilik/ortaklık: yalnızca Süper Admin / Finans / Pazarlama
  if (!hasRole(session, ["admin", "finance", "marketing"])) {
    return err("Bu işlem için yetkiniz yok.", 403);
  }

  let body: Body;
  try {
    body = await req.json();
  } catch {
    return err("Geçersiz istek.");
  }
  if (body.action !== "invite") return err("Geçersiz işlem.");

  const email = (body.email ?? "").trim();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return err("Geçersiz e-posta adresi.");

  const smtp = await getSetting<Record<string, string | boolean>>("smtp");
  if (!smtp || !smtp.host || !smtp.username || !smtp.password) {
    return err("SMTP yapılandırılmamış — mail-settings sayfasından ayarlayın.", 409);
  }

  const level = body.level || "Standart";
  const commission = body.commission || "25";
  const note = (body.note ?? "").trim();

  const text = [
    "Merhaba,",
    "",
    "Heraklesbet ortaklık programına davetlisiniz.",
    "",
    `Seviye: ${level}`,
    `Komisyon oranı: %${commission}`,
    note ? `Not: ${note}` : "",
    "",
    "Başvurunuz onaylandığında size özel ortaklık bağlantınız iletilecektir.",
    "",
    "Heraklesbet Ekibi",
  ]
    .filter(Boolean)
    .join("\n");

  const result = await sendMail(smtp as unknown as SmtpConfig, email, "Heraklesbet Ortaklık Daveti", text);
  if (!result.ok) return err(`SMTP gönderimi başarısız: ${result.error}`, 502);

  const db = createServiceClient();
  if (db) {
    await db.from("activity_logs").insert({
      team: session.team ?? "Admin",
      operator: session.username,
      action: "affiliate.invite",
      summary: `${session.username} ${email} adresine ortaklık daveti gönderdi (${level}, %${commission})`,
      target: email,
    });
  }

  return NextResponse.json({ ok: true, message: `Davet gönderildi (${email}).` });
}
