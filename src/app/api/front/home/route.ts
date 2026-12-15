import { NextResponse } from "next/server";
import { getSiteHome } from "@/lib/data/site-content";

/**
 * GET /api/front/home — anasayfa ayarları (herkese açık):
 * açılış pop-up'ları, giriş modalı ve bakım modu.
 * /front kabuğu bu uçtan okur; "Site İçeriği" sayfasındaki Kaydet ile güncellenir.
 */
export async function GET() {
  const home = await getSiteHome();
  return NextResponse.json(
    { slides: home.slides, loginModal: home.loginModal, maintenance: home.maintenance },
    {
      headers: {
        "Cache-Control": "public, max-age=15, s-maxage=60, stale-while-revalidate=300",
      },
    }
  );
}
