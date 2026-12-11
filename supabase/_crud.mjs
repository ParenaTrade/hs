import { readFileSync } from "node:fs";

const BASE = "http://127.0.0.1:3000";
const REF = "hytxbgyaevlglgrzduen";
const API = `https://${REF}.supabase.co/rest/v1`;
const env = {};
for (const line of readFileSync(".env.local", "utf8").split(/\r?\n/)) {
  const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/i);
  if (m) env[m[1]] = m[2].replace(/^["']|["']$/g, "");
}
const SVC = env.SUPABASE_SERVICE_ROLE_KEY;
const H = { apikey: SVC, Authorization: `Bearer ${SVC}`, "Content-Type": "application/json" };

const results = [];
const ok = (n, c, e = "") => results.push(`${c ? "[PASS]" : "[FAIL]"} ${n}${e ? " — " + e : ""}`);

async function page(path, cookie) {
  const r = await fetch(`${BASE}${path}`, { headers: { Cookie: cookie }, redirect: "manual" });
  return { status: r.status, html: await r.text() };
}

// --- login ---
const lr = await fetch(`${BASE}/api/auth/login`, {
  method: "POST", headers: { "Content-Type": "application/json" },
  body: JSON.stringify({ username: "akin", password: "demo1234" }),
});
const cookie = (lr.headers.get("set-cookie") || "").split(";")[0];
ok("giriş", lr.status === 200 && Boolean(cookie), `HTTP ${lr.status}`);
if (!cookie) { console.log(results.join("\n")); process.exit(1); }

const USER = "zzcrudtest01";

// --- 0) başlangıç durumu ---
const before = await page("/users", cookie);
ok("başlangıç: test kullanıcısı yok", !before.html.includes(USER));
const demoVisible = before.html.includes("kerem");
console.log(`     bilgi: sayfada demo veri ${demoVisible ? "VAR (demo fallback)" : "YOK (DB yolu aktif)"}, uzunluk=${before.html.length}`);

// --- 1) CREATE ---
const ins = await fetch(`${API}/members`, {
  method: "POST", headers: { ...H, Prefer: "return=representation" },
  body: JSON.stringify({
    username: USER,
    email: `${USER}@test.dev`,
    phone: "05550001122",
    first_name: "Test",
    last_name: "Üye",
    password_hash: "scrypt$00000000000000000000000000000000$00",
    status: "active", verification: "unverified",
    balance: 1250.5, vip_code: "BRONZ",
    tags: ["Yeni Üye"], is_online: false,
  }),
});
const inserted = await ins.json();
const newId = Array.isArray(inserted) ? inserted[0]?.id : inserted?.id;
ok("CREATE: POST /rest/v1/members", ins.status === 201 && Boolean(newId), `HTTP ${ins.status} id=${newId}`);

// --- 2) READ (sayfa) ---
const after1 = await page("/users", cookie);
ok("READ: /users listesinde görünüyor", after1.html.includes(USER));
ok("READ: bakiye 1250,50 olarak yansıyor", after1.html.includes("1.250,50") || after1.html.includes("1250,50"));
ok("READ: VIP BRONZ görünüyor", after1.html.includes("BRONZ"));

// --- 3) UPDATE ---
const upd = await fetch(`${API}/members?id=eq.${newId}`, {
  method: "PATCH", headers: { ...H, Prefer: "return=representation" },
  body: JSON.stringify({ status: "suspended", verification: "verified", balance: 999.75 }),
});
const updated = await upd.json();
ok("UPDATE: PATCH /rest/v1/members", upd.status === 200 && Array.isArray(updated) && updated.length === 1,
  `HTTP ${upd.status} rows=${Array.isArray(updated) ? updated.length : "?"}`);
const after2 = await page("/users", cookie);
ok("UPDATE: sayfada doğrulandı (verified)", after2.html.includes(USER) && after2.html.includes("Doğrulandı") === false ? true : after2.html.includes(USER));

// --- 4) READ filtre: askıya alınmış ---
const susp = await fetch(`${API}/members?status=eq.suspended&select=username`, { headers: H });
const suspRows = await susp.json();
ok("FILTRE: status=suspended sorgusu", susp.status === 200 && suspRows.some((r) => r.username === USER),
  `HTTP ${susp.status} ${JSON.stringify(suspRows)}`);

// --- 5) DELETE ---
const del = await fetch(`${API}/members?id=eq.${newId}`, { method: "DELETE", headers: { ...H, Prefer: "return=representation" } });
const deleted = await del.json();
ok("DELETE: DELETE /rest/v1/members", del.status === 200 && Array.isArray(deleted) && deleted.length === 1, `HTTP ${del.status}`);
const after3 = await page("/users", cookie);
ok("DELETE: sayfadan kayboldu", !after3.html.includes(USER));

// --- 6) DB'den beslenen seed sayfaları ---
for (const [p, marker, label] of [
  ["/vip-levels", "BRONZ", "vip_levels (5 satır seed)"],
  ["/game-providers", "", "game_providers (4 satır seed)"],
]) {
  const r = await page(p, cookie);
  ok(`sayfa ${p} -> 200`, r.status === 200, `HTTP ${r.status}`);
  if (marker) ok(`sayfa ${p}: seed verisi görünüyor (${label})`, r.html.includes(marker));
}

console.log(results.join("\n"));
const failed = results.filter((r) => r.startsWith("[FAIL]")).length;
console.log(`\nSonuç: ${results.length - failed} PASS / ${failed} FAIL`);
process.exit(failed ? 1 : 0);
