import { NextResponse } from "next/server";
import { clearMemberSession } from "@/lib/member-auth";

/** POST /api/member/logout — oyuncu oturumunu kapatır. */
export async function POST() {
  await clearMemberSession();
  return NextResponse.json({ ok: true });
}
