import { NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase";

/**
 * GET /api/front/payments — oyuncuya görünen AKTİF yatırım yöntemleri (herkese açık).
 * Kaynak: payment_methods tablosu (Admin > Ödeme Yöntemleri sayfasından yönetilir).
 * Tablo boşsa veya okunamazsa `methods: []` döner; oyuncu arayüzü kendi
 * yedek listesine düşer (sahte veri gösterilmaz).
 */

const CACHE = {
  "Cache-Control": "public, max-age=30, s-maxage=60, stale-while-revalidate=300",
};

export async function GET() {
  const db = createServiceClient();
  if (!db) return NextResponse.json({ methods: [] }, { headers: CACHE });

  try {
    const { data, error } = await db
      .from("payment_methods")
      .select("slug, label, kind, min_amount, max_amount, fee_pct, fee_fixed, sort_order")
      .eq("active", true)
      .order("sort_order", { ascending: true });
    if (error) throw error;

    const methods = (data ?? []).map((r) => ({
      value: String(r.slug),
      label: String(r.label),
      kind: String(r.kind),
      min: Number(r.min_amount ?? 0),
      max: Number(r.max_amount ?? 0),
    }));
    return NextResponse.json({ methods }, { headers: CACHE });
  } catch (e) {
    console.error("[front/payments]", e);
    return NextResponse.json({ methods: [] }, { headers: CACHE });
  }
}
