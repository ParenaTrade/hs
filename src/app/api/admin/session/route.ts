import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { createServiceClient } from "@/lib/supabase";

/** operator_role (enum) → paneldeki Türkçe etiket. */
const ROLE_LABELS: Record<string, string> = {
  admin: "Süper Admin",
  finance: "Finans",
  support: "Canlı Destek",
  marketing: "Pazarlama",
  viewer: "Görüntüleyici",
};

/**
 * GET /api/admin/session — üst bar / sidebar için oturum bilgisi + canlı çevrimiçi sayısı.
 * 401: operatör oturumu yok.
 */
export async function GET() {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Oturum bulunamadı." }, { status: 401 });

  const db = createServiceClient();

  let email: string | null = null;
  let displayName = session.username;
  if (db) {
    try {
      const [opRes, onlineRes] = await Promise.all([
        db
          .from("operators")
          .select("email, username")
          .eq("id", session.sub)
          .maybeSingle(),
        db
          .from("members")
          .select("id", { count: "exact", head: true })
          .eq("is_online", true),
      ]);
      if (opRes.data) {
        email = (opRes.data.email as string | null) ?? null;
        displayName = String(opRes.data.username ?? session.username);
      }
      const onlineCount = onlineRes.count ?? 0;

      return NextResponse.json({
        username: session.username,
        displayName,
        email,
        role: session.role,
        roleLabel: ROLE_LABELS[session.role] ?? "Operatör",
        team: session.team,
        onlineCount,
      });
    } catch {
      // Supabase hatası → yalnızca oturum bilgisi dön
    }
  }

  return NextResponse.json({
    username: session.username,
    displayName,
    email,
    role: session.role,
    roleLabel: ROLE_LABELS[session.role] ?? "Operatör",
    team: session.team,
    onlineCount: 0,
  });
}
