import { NextResponse } from "next/server";
import { clearSession, clientIp, getSession } from "@/lib/auth";
import { createServiceClient } from "@/lib/supabase";

/** POST /api/auth/logout — operatör oturumunu kapatır ve açık oturum kaydını sonlandırır. */
export async function POST(req: Request) {
  const session = await getSession();
  await clearSession();

  const db = createServiceClient();
  if (db && session) {
    try {
      const nowIso = new Date().toISOString();
      const ipVal = clientIp(req);
      const ip = ipVal === "—" ? null : ipVal;

      if (session.sid) {
        // Yeni nesil oturum: doğrudan bu oturumun kaydını sonlandır.
        const { error } = await db
          .from("operator_sessions")
          .update({ revoked_at: nowIso })
          .eq("id", session.sid)
          .eq("operator_id", session.sub)
          .is("revoked_at", null);
        if (error) console.error("[auth] session revoke:", error);
      } else {
        // Eski cookie (sid'siz): IP eşleşen, yoksa en yeni oturumu kapat.
        const { data } = await db
          .from("operator_sessions")
          .select("id, ip")
          .eq("operator_id", session.sub)
          .is("revoked_at", null)
          .order("created_at", { ascending: false })
          .limit(10);
        const rows = data ?? [];
        const target = rows.find((r) => ip && r.ip === ip) ?? rows[0];
        if (target) {
          const { error } = await db
            .from("operator_sessions")
            .update({ revoked_at: nowIso })
            .eq("id", String(target.id));
          if (error) console.error("[auth] session revoke:", error);
        }
      }

      await db.from("activity_logs").insert({
        team: session.team ?? "Admin",
        operator_id: session.sub,
        operator: session.username,
        action: "operator.logout",
        summary: `${session.username} oturumu kapattı`,
        target: session.username,
      });
    } catch (e) {
      console.error("[auth] logout:", e);
    }
  }

  return NextResponse.json({ ok: true });
}
