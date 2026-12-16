import { NextResponse } from "next/server";
import { getSession, hasRole } from "@/lib/auth";
import { createServiceClient } from "@/lib/supabase";

/**
 * POST /api/admin/wallets — Cüzdan işlemleri.
 * body:
 *   { action: "check", address, memberId? } → TRON halka açık API'den bakiyeyi okur,
 *        members.wallet_checked_at'ı günceller.
 */

interface Body {
  action?: "check";
  address?: string;
  memberId?: string;
}

const err = (error: string, status = 400) => NextResponse.json({ error }, { status });

export async function POST(req: Request) {
  const session = await getSession();
  if (!session) return err("Oturum bulunamadı.", 401);
  // Bakiye işlemleri: yalnızca Süper Admin / Finans
  if (!hasRole(session, ["admin", "finance"])) {
    return err("Bu işlem için yetkiniz yok.", 403);
  }

  let body: Body;
  try {
    body = await req.json();
  } catch {
    return err("Geçersiz istek.");
  }

  if (body.action === "check") {
    const address = (body.address ?? "").trim();
    if (!/^T[1-9A-HJ-NP-Za-km-z]{25,44}$/.test(address)) {
      return err("Geçerli bir TRON adresi değil.");
    }

    /* Base58 → hex (0x41 öneki) — TRON HTTP API hex adres bekler */
    const B58 = "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz";
    const ZERO = BigInt(0);
    const FIFTY_EIGHT = BigInt(58);
    const FF = BigInt(255);
    const EIGHT = BigInt(8);
    let num = ZERO;
    let bad = false;
    for (const ch of address) {
      const idx = B58.indexOf(ch);
      if (idx < 0) {
        bad = true;
        break;
      }
      num = num * FIFTY_EIGHT + BigInt(idx);
    }
    const bytes: number[] = [];
    if (!bad) {
      while (num > ZERO) {
        bytes.unshift(Number(num & FF));
        num >>= EIGHT;
      }
      for (const ch of address) {
        if (ch === "1") bytes.unshift(0);
        else break;
      }
    }
    // 21 byte: 0x41 + 20 byte hesap anahtarı (checksum yoksayılır)
    const hex = bytes.length >= 21 ? bytes.slice(0, 21).map((b) => b.toString(16).padStart(2, "0")).join("") : null;

    /* TRON halka açık fullnode'undan bakiyeyi oku */
    let sun: number | null = null;
    if (hex) {
      try {
        const res = await fetch("https://api.trongrid.io/wallet/getaccount", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ address: hex }),
          signal: AbortSignal.timeout(12000),
        });
        if (res.ok) {
          const data = (await res.json()) as { balance?: number };
          sun = typeof data.balance === "number" ? data.balance : 0;
        }
      } catch {
        /* ağ hatası → bakiye null kalır */
      }
    }

    /* Son kontrol zamanını güncelle */
    const db = createServiceClient();
    if (db && body.memberId) {
      await db
        .from("members")
        .update({ wallet_checked_at: new Date().toISOString() })
        .eq("id", body.memberId);
      await db.from("activity_logs").insert({
        team: session.team ?? "Admin",
        operator: session.username,
        action: "wallet.check",
        summary: `${session.username} cüzdan bakiyesini kontrol etti`,
        target: body.memberId,
      });
    }

    if (sun === null) {
      return NextResponse.json(
        { ok: false, error: "TRON RPC'sinden bakiye okunamadı; adres ağa bağlı olmayabilir." },
        { status: 502 },
      );
    }

    return NextResponse.json({
      ok: true,
      balance: sun / 1_000_000, // TRX
      message: `Bakiye okundu: ${(sun / 1_000_000).toLocaleString("tr-TR", { maximumFractionDigits: 6 })} TRX`,
    });
  }

  return err("Geçersiz işlem.");
}
