import { NextResponse } from "next/server";
import { getSession, hasRole } from "@/lib/auth";
import { createServiceClient } from "@/lib/supabase";

/**
 * POST /api/admin/kyc — KYC belge kararları.
 * body: { action: "approve" | "reject", docId, reason? }
 * Onay: kyc_documents.status=approved + members.verification=verified
 * Red : kyc_documents.status=rejected + members.verification=rejected + reject_reason
 */

interface Body {
  action?: "approve" | "reject";
  docId?: string;
  reason?: string;
}

const err = (error: string, status = 400) => NextResponse.json({ error }, { status });

export async function POST(req: Request) {
  const session = await getSession();
  if (!session) return err("Oturum bulunamadı.", 401);
  // KYC onay/red: yalnızca Süper Admin / Canlı Destek
  if (!hasRole(session, ["admin", "support"])) return err("Bu işlem için yetkiniz yok.", 403);

  let body: Body;
  try {
    body = await req.json();
  } catch {
    return err("Geçersiz istek.");
  }
  if (!body.action || !body.docId) return err("İşlem veya belge kimliği eksik.");
  if (body.action === "reject" && (body.reason ?? "").trim().length < 3) {
    return err("Red gerekçesi zorunludur.");
  }

  const db = createServiceClient();
  if (!db) return err("Veritabanı yapılandırması yok.", 503);

  const { data: doc, error: dErr } = await db
    .from("kyc_documents")
    .select("id, member_id, status")
    .eq("id", body.docId)
    .maybeSingle();
  if (dErr) return err(dErr.message, 500);
  if (!doc) return err("Belge bulunamadı.", 404);

  const now = new Date().toISOString();
  const { error: uErr } = await db
    .from("kyc_documents")
    .update({
      status: body.action === "approve" ? "approved" : "rejected",
      reject_reason: body.action === "reject" ? body.reason!.trim() : null,
      reviewed_at: now,
    })
    .eq("id", body.docId);
  if (uErr) return err(uErr.message, 500);

  const { error: mErr } = await db
    .from("members")
    .update({
      verification: body.action === "approve" ? "verified" : "rejected",
      updated_at: now,
    })
    .eq("id", doc.member_id);
  if (mErr) return err(mErr.message, 500);

  await db.from("activity_logs").insert({
    team: session.team ?? "Admin",
    operator: session.username,
    action: `kyc.${body.action}`,
    summary:
      body.action === "approve"
        ? `${session.username} KYC belgesini onayladı`
        : `${session.username} KYC belgesini reddetti: ${body.reason}`,
    target: doc.member_id,
  });

  return NextResponse.json({
    ok: true,
    message:
      body.action === "approve"
        ? "Belge onaylandı — üye doğrulandı."
        : "Belge reddedildi — üye yeniden belge gönderebilir.",
  });
}
