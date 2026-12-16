import { NextResponse } from "next/server";
import { connect } from "net";
import { getSession, hasRole } from "@/lib/auth";
import { saveSetting, getSetting, type SettingKey } from "@/lib/data/settings";

/**
 * POST /api/admin/settings — Ayar sayfalarının backend'i.
 * body:
 *   { action: "save", key, value }        → settings tablosuna yazar
 *   { action: "smtp-test", host?, port? } → SMTP sunucusuna gerçek TCP bağlantısı dener
 *   { action: "sms-test", phone }         → yapılandırıldıysa sağlayıcıya gerçek istek atar
 * 401: operatör oturumu yok.
 */

interface Body {
  action?: "save" | "smtp-test" | "sms-test" | "telegram-test";
  key?: SettingKey;
  value?: unknown;
  host?: string;
  port?: string;
  phone?: string;
  token?: string;
  chatId?: string;
}

const err = (error: string, status = 400) => NextResponse.json({ error }, { status });

const VALID_KEYS: SettingKey[] = [
  "smtp",
  "sms",
  "verification",
  "telegram",
  "mobile_app",
  "site_home",
  "site_content",
];

/** GET /api/admin/settings?key=site_home — tek anahtarı okur (operatör oturumu şart). */
export async function GET(req: Request) {
  const session = await getSession();
  if (!session) return err("Oturum bulunamadı.", 401);
  // Site/SMTP ayarları: yalnızca Süper Admin
  if (!hasRole(session, ["admin"])) return err("Bu işlem için yetkiniz yok.", 403);

  const key = new URL(req.url).searchParams.get("key") as SettingKey | null;
  if (!key || !VALID_KEYS.includes(key)) return err("Geçersiz ayar anahtarı.");

  const value = await getSetting<unknown>(key);
  return NextResponse.json({ key, value });
}

/** SMTP sunucusuna bağlantı kurup banner'ı okur (gerçek erişilebilirlik testi). */
function probeSmtp(host: string, port: number, timeoutMs = 6000): Promise<{ ok: boolean; banner?: string; error?: string }> {
  return new Promise((resolve) => {
    const socket = connect({ host, port });
    let settled = false;
    const done = (r: { ok: boolean; banner?: string; error?: string }) => {
      if (settled) return;
      settled = true;
      socket.destroy();
      resolve(r);
    };
    socket.setTimeout(timeoutMs, () => done({ ok: false, error: `Bağlantı zaman aşımına uğradı (${timeoutMs} ms).` }));
    socket.once("error", (e: NodeJS.ErrnoException) =>
      done({ ok: false, error: `Bağlantı kurulamadı: ${e.message}` }),
    );
    socket.once("data", (buf: Buffer) => done({ ok: true, banner: buf.toString("utf8").trim().slice(0, 200) }));
    socket.once("connect", () => {
      // Bazı sunucular banner göndermez; kısa bekleme sonrası bağlantı yeterli sayılır.
      setTimeout(() => done({ ok: true, banner: "Bağlantı kuruldu (banner yok)." }), 2500);
    });
  });
}

export async function POST(req: Request) {
  const session = await getSession();
  if (!session) return err("Oturum bulunamadı.", 401);
  // Site/SMTP ayarları: yalnızca Süper Admin
  if (!hasRole(session, ["admin"])) return err("Bu işlem için yetkiniz yok.", 403);

  let body: Body;
  try {
    body = await req.json();
  } catch {
    return err("Geçersiz istek.");
  }

  /* ── Kaydet ────────────────────────────────────────────────── */
  if (body.action === "save") {
    if (!body.key || !VALID_KEYS.includes(body.key)) return err("Geçersiz ayar anahtarı.");
    if (body.value === undefined) return err("Kaydedilecek değer yok.");

    const ok = await saveSetting(body.key, body.value, {
      operator: session.username,
      team: session.team ?? "Admin",
      summary: `${session.username} ayar güncelledi: ${body.key}`,
    });
    if (!ok) return err("Ayar kaydedilemedi. (settings tablosu mevcut mu?)", 500);

    return NextResponse.json({ ok: true, message: "Ayarlar kaydedildi." });
  }

  /* ── SMTP bağlantı testi (gerçek TCP) ──────────────────────── */
  if (body.action === "smtp-test") {
    const smtp = (await getSetting<Record<string, string>>("smtp")) ?? {};
    const host = body.host || smtp.host || "";
    const port = Number(body.port || smtp.port || 587);
    if (!host) return err("SMTP sunucu adresi girilmemiş.");
    if (!Number.isFinite(port) || port <= 0) return err("Geçersiz port.");

    const result = await probeSmtp(host, port);
    if (!result.ok) {
      return NextResponse.json(
        { ok: false, error: `SMTP testi başarısız: ${result.error}` },
        { status: 502 },
      );
    }
    return NextResponse.json({
      ok: true,
      message: `SMTP sunucusuna bağlanıldı (${host}:${port}). Banner: ${result.banner}`,
    });
  }

  /* ── SMS testi (sağlayıcı gerçekten yapılandırıldıysa gönderir) ─ */
  if (body.action === "sms-test") {
    const phone = (body.phone ?? "").replace(/\D/g, "");
    if (phone.length < 10) return err("Geçerli bir telefon numarası girin.");

    const sms = (await getSetting<Record<string, string>>("sms")) ?? {};
    const apiUrl = String(sms.apiUrl ?? "");
    const apiKey = String(sms.apiKey ?? "");
    if (!apiUrl || !apiKey) {
      return err(
        "SMS sağlayıcısı yapılandırılmamış (apiUrl/apiKey boş). Ayarları kaydedip tekrar deneyin.",
        409,
      );
    }

    try {
      const res = await fetch(apiUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${apiKey}` },
        body: JSON.stringify({
          apiKey,
          sender: sms.sender ?? "Heraklesbet",
          to: phone,
          text: "Heraklesbet SMS test mesaji. Dogrulama kanali calisiyor.",
        }),
        signal: AbortSignal.timeout(12000),
      });
      const text = (await res.text()).slice(0, 300);
      if (!res.ok) {
        return NextResponse.json(
          { ok: false, error: `Sağlayıcı hatası (HTTP ${res.status}): ${text}` },
          { status: 502 },
        );
      }
      return NextResponse.json({ ok: true, message: `Test SMS'i gönderildi (${phone}). Sağlayıcı yanıtı: ${text}` });
    } catch (e) {
      return NextResponse.json(
        { ok: false, error: `SMS sağlayıcısına ulaşılamadı: ${(e as Error).message}` },
        { status: 502 },
      );
    }
  }

  /* ── Telegram test mesajı (gerçek Bot API çağrısı) ──────────── */
  if (body.action === "telegram-test") {
    const tg = (await getSetting<Record<string, string>>("telegram")) ?? {};
    const token = body.token || String(tg.token ?? "");
    const chatId = body.chatId || String(tg.chatId ?? "");
    if (!token || !chatId) return err("Bot Token veya Chat ID boş.", 409);
    if (token.includes("*")) return err("Görünür token kayıtlı değil; gerçek token'ı kaydedin.", 409);

    try {
      const res = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          chat_id: chatId,
          text: "Heraklesbet — Telegram bildirim kanalı test mesajı. Bu mesaj gerçek Bot API üzerinden gönderildi.",
        }),
        signal: AbortSignal.timeout(12000),
      });
      const data = (await res.json().catch(() => null)) as
        | { ok?: boolean; description?: string }
        | null;
      if (!res.ok || !data?.ok) {
        return NextResponse.json(
          { ok: false, error: `Telegram hatası: ${data?.description ?? `HTTP ${res.status}`}` },
          { status: 502 },
        );
      }
      return NextResponse.json({ ok: true, message: `Test mesajı ${chatId} chat ID'sine gönderildi.` });
    } catch (e) {
      return NextResponse.json(
        { ok: false, error: `Telegram API'ye ulaşılamadı: ${(e as Error).message}` },
        { status: 502 },
      );
    }
  }

  return err("Geçersiz işlem.");
}
