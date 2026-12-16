// Geçici test operatörüyle 2FA akışının uçtan uca doğrulaması.
// Kullanıcı: test2fa / demo1234 (totp_enabled) — test sonunda silinir.
const { createHmac, randomBytes, scryptSync } = require("crypto");
const fs = require("fs");
const path = require("path");

const ROOT = path.join(__dirname, "..");
const BASE = "http://localhost:3001";
const env = fs.readFileSync(path.join(ROOT, ".env.local"), "utf8");
const KEY = (env.match(/^SUPABASE_SERVICE_ROLE_KEY=(.*)$/m) || [])[1].trim().replace(/^["']|["']$/g, "");
const URL = (env.match(/^NEXT_PUBLIC_SUPABASE_URL=(.*)$/m) || [])[1].trim().replace(/^["']|["']$/g, "");
const REST = `${URL}/rest/v1`;
const H = { apikey: KEY, Authorization: `Bearer ${KEY}`, "Content-Type": "application/json" };

const B32 = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
function b32(buf) {
  let bits = 0, value = 0, out = "";
  for (const b of buf) {
    value = (value << 8) | b; bits += 8;
    while (bits >= 5) { bits -= 5; out += B32[(value >>> bits) & 31]; value &= (1 << bits) - 1; }
  }
  if (bits > 0) out += B32[(value << (5 - bits)) & 31];
  return out;
}
function totp(secret, counter) {
  const buf = Buffer.alloc(8);
  buf.writeBigUInt64BE(BigInt(counter));
  const clean = secret.replace(/=+$/, "").toUpperCase();
  let bits = 0, value = 0; const bytes = [];
  for (const ch of clean) {
    const idx = B32.indexOf(ch); if (idx < 0) continue;
    value = (value << 5) | idx; bits += 5;
    if (bits >= 8) { bits -= 8; bytes.push((value >>> bits) & 0xff); }
  }
  const hmac = createHmac("sha1", Buffer.from(bytes)).update(buf).digest();
  const offset = hmac[hmac.length - 1] & 0x0f;
  const bin = ((hmac[offset] & 0x7f) << 24) | (hmac[offset + 1] << 16) | (hmac[offset + 2] << 8) | hmac[offset + 3];
  return String(bin % 1000000).padStart(6, "0");
}
function hashPassword(pw) {
  const salt = randomBytes(16).toString("hex");
  return `scrypt$${salt}$${scryptSync(pw, salt, 64).toString("hex")}`;
}
function cookies(res) {
  const raw = res.headers.getSetCookie ? res.headers.getSetCookie() : [];
  const jar = {};
  for (const c of raw) {
    const [pair] = c.split(";");
    const i = pair.indexOf("=");
    jar[pair.slice(0, i).trim()] = pair.slice(i + 1);
  }
  return jar;
}

(async () => {
  // Önceki testten kalma satırı temizle
  await fetch(`${REST}/activity_logs?operator=test2fa`, { method: "DELETE", headers: H });
  await fetch(`${REST}/operators?username=eq.test2fa`, { method: "DELETE", headers: H });

  const secret = b32(randomBytes(20));
  const insertRes = await fetch(`${REST}/operators`, {
    method: "POST",
    headers: { ...H, Prefer: "return=representation" },
    body: JSON.stringify({
      username: "test2fa",
      email: "test2fa@heraklesbet.com",
      full_name: "Test 2FA",
      password_hash: hashPassword("demo1234"),
      role: "admin",
      team: "Admin",
      active: true,
      totp_enabled: true,
      totp_secret: secret,
    }),
  });
  const body = await insertRes.json();
  if (!insertRes.ok || !Array.isArray(body)) {
    console.log("INSERT_ERR", insertRes.status, JSON.stringify(body));
    process.exit(1);
  }
  const op = body;
  const id = op[0].id;
  console.log("operator created:", id);

  const login = async () => {
    const res = await fetch(`${BASE}/api/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username: "test2fa", password: "demo1234" }),
    });
    return { status: res.status, json: await res.json(), jar: cookies(res) };
  };

  // 1) Login → twoFactor bekleniyor, oturum YOK
  const l1 = await login();
  console.log("login:", l1.status, JSON.stringify(l1.json), "sessionCookie=" + Boolean(l1.jar["backoffice-session"]), "pendingCookie=" + Boolean(l1.jar["backoffice-2fa"]));
  if (!l1.json.twoFactor || l1.jar["backoffice-session"]) { console.log("FAIL: twoFactor handshake"); process.exit(1); }

  // 2) Yanlış kod → 401
  const w = await fetch(`${BASE}/api/auth/2fa`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Cookie: `backoffice-2fa=${l1.jar["backoffice-2fa"]}` },
    body: JSON.stringify({ code: "000000" }),
  });
  console.log("wrong code:", w.status, JSON.stringify(await w.json()));

  // 3) Doğru kod → oturum
  const code = totp(secret, Math.floor(Date.now() / 30000));
  const okRes = await fetch(`${BASE}/api/auth/2fa`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Cookie: `backoffice-2fa=${l1.jar["backoffice-2fa"]}` },
    body: JSON.stringify({ code }),
  });
  const okJson = await okRes.json().catch(() => ({}));
  const okJar = cookies(okRes);
  console.log("correct code:", okRes.status, JSON.stringify(okJson), "sessionCookie=" + Boolean(okJar["backoffice-session"]));
  if (!okJar["backoffice-session"]) { console.log("FAIL: no session"); process.exit(1); }

  // 4) Oturum çalışmalı
  const s = await fetch(`${BASE}/api/admin/session`, { headers: { Cookie: `backoffice-session=${okJar["backoffice-session"]}` } });
  console.log("session:", s.status, JSON.stringify(await s.json()));

  // 5) Bekleyen cookie tekrar kullanılamamalı (tek kullanımlık)
  const reuse = await fetch(`${BASE}/api/auth/2fa`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Cookie: `backoffice-2fa=${l1.jar["backoffice-2fa"]}` },
    body: JSON.stringify({ code: totp(secret, Math.floor(Date.now() / 30000)) }),
  });
  console.log("pending reuse:", reuse.status, JSON.stringify(await reuse.json()));

  // 6) Hız sınırı: art arda yanlış denemeler → 429
  let limited = false;
  for (let i = 0; i < 7; i++) {
    const li = await login();
    const r = await fetch(`${BASE}/api/auth/2fa`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: `backoffice-2fa=${li.jar["backoffice-2fa"] || ""}` },
      body: JSON.stringify({ code: "111111" }),
    });
    if (r.status === 429) { console.log("rate limit hit at attempt", i + 1); limited = true; break; }
  }
  if (!limited) console.log("WARN: rate limit not observed");

  // Temizlik: loglar + operatör
  await fetch(`${REST}/activity_logs?operator_id=eq.${id}`, { method: "DELETE", headers: H });
  await fetch(`${REST}/activity_logs?operator=test2fa`, { method: "DELETE", headers: H });
  const del = await fetch(`${REST}/operators?id=eq.${id}`, { method: "DELETE", headers: H });
  console.log("cleanup operator delete status:", del.status);
  console.log("DONE");
})().catch((e) => { console.error("FATAL", e); process.exit(1); });
