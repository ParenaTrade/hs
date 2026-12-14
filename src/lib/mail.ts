import { connect, Socket } from "net";
import tls, { TLSSocket } from "tls";

/**
 * Minimal SMTP istemcisi — harici kütüphane olmadan gerçek e-posta gönderimi.
 * Destek: implicit TLS (465) ve STARTTLS (587/25), AUTH LOGIN.
 * Yapılandırma settings.smtp tablosundan gelir (mail-settings sayfası).
 */

export interface SmtpConfig {
  host: string;
  port?: string | number;
  username?: string;
  password?: string;
  from?: string;
}

export interface MailResult {
  ok: boolean;
  error?: string;
  log?: string[];
}

const BASE64 = (s: string) => Buffer.from(s, "utf8").toString("base64");

/** "<ad> <adres>" biçiminden adresi çıkarır. */
function extractAddress(from: string): string {
  const m = from.match(/<([^>]+)>/);
  if (m) return m[1];
  const t = from.trim();
  return t.includes(" ") ? t.slice(t.lastIndexOf(" ") + 1).replace(/"/g, "") : t;
}

/** SMTP yanıtlarını satır satır okuyan oturum. */
class SmtpSession {
  private buf = "";
  private pending: string[] = [];
  private waiters: Array<{ resolve: (line: string) => void }> = [];
  private closed = false;

  constructor(private sock: TLSSocket) {
    sock.on("data", (chunk: Buffer) => {
      this.buf += chunk.toString("utf8");
      this.drain();
    });
    sock.on("error", () => this.fail());
    sock.on("close", () => this.fail());
  }

  private fail() {
    this.closed = true;
    const w = this.waiters.shift();
    if (w) w.resolve("000 Connection closed");
    this.waiters = [];
  }

  private drain() {
    for (;;) {
      const idx = this.buf.indexOf("\r\n");
      if (idx < 0) return;
      const line = this.buf.slice(0, idx);
      this.buf = this.buf.slice(idx + 2);
      this.pending.push(line);
      // Tam yanıt: "250 metin" (son satır boşluksa biter; "250-" devam satırıdır).
      if (/^\d{3} /.test(line)) {
        const full = this.pending.join("\n");
        this.pending = [];
        const w = this.waiters.shift();
        if (w) w.resolve(full);
      }
    }
  }

  read(): Promise<string> {
    if (this.closed) return Promise.resolve("000 Connection closed");
    return new Promise((resolve) => this.waiters.push({ resolve }));
  }

  async cmd(c: string): Promise<string> {
    this.sock.write(c + "\r\n");
    return this.read();
  }

  write(raw: string): void {
    this.sock.write(raw);
  }

  destroy() {
    try {
      this.sock.destroy();
    } catch {
      /* yoksay */
    }
  }
}

function once<T>(emitter: NodeJS.EventEmitter, ok: string, fail: string[]): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    emitter.once(ok, (...args: unknown[]) => resolve(args[0] as T));
    for (const f of fail) emitter.once(f, (e?: Error) => reject(e ?? new Error(f)));
  });
}

/** SMTP üzerinden tek bir e-posta gönderir. */
export async function sendMail(
  cfg: SmtpConfig,
  to: string,
  subject: string,
  text: string,
): Promise<MailResult> {
  const host = cfg.host?.trim();
  const port = Number(cfg.port || 587);
  if (!host) return { ok: false, error: "SMTP sunucu adresi yapılandırılmamış." };
  if (!cfg.username || !cfg.password) return { ok: false, error: "SMTP kullanıcı adı/parolası yapılandırılmamış." };

  const from = extractAddress(cfg.from || cfg.username);
  const log: string[] = [];
  let sock: TLSSocket | null = null;
  let session: SmtpSession | null = null;
  let plain: Socket | null = null;

  try {
    plain = connect({ host, port });
    plain.setTimeout(15000);
    await once<void>(plain, "connect", ["error", "timeout"]);

    if (port === 465) {
      // Implicit TLS
      sock = await once<TLSSocket>(
        tls.connect({ socket: plain, servername: host }),
        "secureConnect",
        ["error"],
      );
    } else {
      sock = plain as unknown as TLSSocket;
    }

    session = new SmtpSession(sock);
    let line = await session.read();
    log.push("S: " + line);
    if (!line.startsWith("220")) return { ok: false, error: `Karşılama hatası: ${line}`, log };

    line = await session.cmd("EHLO heraklesbet.local");
    log.push("C: EHLO / S: " + line);
    if (!line.startsWith("250")) return { ok: false, error: `EHLO hatası: ${line}`, log };

    // STARTTLS (465 dışındaki portlarda)
    if (port !== 465 && /STARTTLS/i.test(line)) {
      line = await session.cmd("STARTTLS");
      log.push("C: STARTTLS / S: " + line);
      if (!line.startsWith("220")) return { ok: false, error: `STARTTLS hatası: ${line}`, log };

      const upgraded = tls.connect({ socket: plain, servername: host });
      sock = await once<TLSSocket>(upgraded, "secureConnect", ["error"]);
      session.destroy();
      session = new SmtpSession(sock);

      line = await session.cmd("EHLO heraklesbet.local");
      log.push("C: EHLO(TLS) / S: " + line);
      if (!line.startsWith("250")) return { ok: false, error: `EHLO (TLS) hatası: ${line}`, log };
    }

    line = await session.cmd("AUTH LOGIN");
    log.push("C: AUTH LOGIN / S: " + line);
    if (line.startsWith("334")) {
      line = await session.cmd(BASE64(cfg.username!));
      log.push("C: <user> / S: " + line);
      if (line.startsWith("334")) {
        line = await session.cmd(BASE64(cfg.password!));
        log.push("C: <pass> / S: " + line);
      }
    }
    if (!line.startsWith("235")) return { ok: false, error: `Kimlik doğrulama hatası: ${line}`, log };

    line = await session.cmd(`MAIL FROM:<${from}>`);
    log.push("C: MAIL FROM / S: " + line);
    if (!line.startsWith("250")) return { ok: false, error: `MAIL FROM hatası: ${line}`, log };

    line = await session.cmd(`RCPT TO:<${to}>`);
    log.push("C: RCPT TO / S: " + line);
    if (!/^25[01]/.test(line)) return { ok: false, error: `RCPT TO hatası: ${line}`, log };

    line = await session.cmd("DATA");
    log.push("C: DATA / S: " + line);
    if (!line.startsWith("354")) return { ok: false, error: `DATA hatası: ${line}`, log };

    const headers = [
      `From: ${cfg.from || from}`,
      `To: <${to}>`,
      `Subject: ${subject}`,
      `Date: ${new Date().toUTCString()}`,
      "MIME-Version: 1.0",
      "Content-Type: text/plain; charset=utf-8",
      "",
    ].join("\r\n");
    // Dot-stuffing: satır başı tek nokta iki nokta yapılır.
    const payload = (headers + "\r\n" + text).replace(/\r\n\./g, "\r\n..");
    session.write(payload + "\r\n.");
    line = await session.read();
    log.push("S: " + line);
    if (!line.startsWith("250")) return { ok: false, error: `Gönderim hatası: ${line}`, log };

    await session.cmd("QUIT");
    return { ok: true, log };
  } catch (e) {
    return { ok: false, error: (e as Error).message, log };
  } finally {
    try {
      session?.destroy();
      if (plain && !plain.destroyed) plain.destroy();
    } catch {
      /* yoksay */
    }
  }
}
