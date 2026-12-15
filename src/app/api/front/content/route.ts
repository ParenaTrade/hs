import { NextResponse } from "next/server";
import { getSiteContent } from "@/lib/data/site-content";

/**
 * GET /api/front/content — Oyuncu ön yüzü içeriği (herkese açık).
 * /front ve wordmark bu uçtan okur; "Site İçeriği" sayfasındaki Kaydet ile güncellenir.
 */
export async function GET() {
  const content = await getSiteContent();
  return NextResponse.json(content, {
    headers: {
      "Cache-Control": "public, max-age=15, s-maxage=60, stale-while-revalidate=300",
    },
  });
}
