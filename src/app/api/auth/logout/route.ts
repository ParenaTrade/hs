import { NextResponse } from "next/server";
import { clearSession, getSession } from "@/lib/auth";
import { createServiceClient } from "@/lib/supabase";

/** POST /api/auth/logout — operatör oturumunu kapatır ve açık oturum kaydını sonlandırır. */
export async function POST(req: Request) {
  const session = await getSession();
  await clearSession();

  const db = createServiceClient();
  if (db && session) {
    try {
      const ip =
        (req.headers.get("x-forwarded-for") ?? "").split(",")[0]?.trim() ||
        req.headers.get("x-real-ip") ||
        null;

      const { data } = await db
        .from("operator_sessions")
        .select("id, ip")
        .eq("operator_id", session.sub)
        .is("revoked_at", null)
        .order("created_at", { ascending: false })
        .limit(10);
      const rows = data ?? [];
      // Aynı IP'deki oturumu, yoksa en yeni oturumu sonlandır.
      const target = rows.find((r) => ip && r.ip === ip) ?? rows[0];
      if (target) {
        const { error } = await db
          .from("operator_sessions")
          .update({ revoked_at: new Date().toISOString() })
          .eq("id", String(target.id));
        if (error) console.error("[auth] session revoke:", error);
      }
    } catch (e) {
      console.error("[auth] logout:", e);
    }
  }

  return NextResponse.json({ ok: true });
}
