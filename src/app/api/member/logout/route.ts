import { NextResponse } from "next/server";
import { clearMemberSession, getMemberSession } from "@/lib/member-auth";
import { createServiceClient } from "@/lib/supabase";

/** POST /api/member/logout — oyuncu oturumunu kapatır. */
export async function POST() {
  const session = await getMemberSession();
  await clearMemberSession();

  // "Çevrimiçi" bilgisi panelde gösterildiği için oturum kapanışını işleyelim.
  const db = createServiceClient();
  if (db && session) {
    const { error } = await db
      .from("members")
      .update({ is_online: false })
      .eq("id", session.sub);
    if (error) console.error("[logout] is_online:", error);
  }

  return NextResponse.json({ ok: true });
}
