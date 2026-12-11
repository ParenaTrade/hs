const BASE = process.env.BASE || "http://127.0.0.1:3000";

async function post(path, body, cookie) {
  const r = await fetch(`${BASE}${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...(cookie ? { Cookie: cookie } : {}) },
    body: JSON.stringify(body),
    redirect: "manual",
  });
  const text = await r.text();
  let j = null;
  try { j = JSON.parse(text); } catch {}
  return { status: r.status, setCookie: r.headers.get("set-cookie"), body: j ?? text.slice(0, 160) };
}

async function get(path, cookie) {
  const r = await fetch(`${BASE}${path}`, {
    headers: cookie ? { Cookie: cookie } : {},
    redirect: "manual",
  });
  const text = await r.text();
  return { status: r.status, len: text.length, has: (s) => text.includes(s), text };
}

const results = [];
const ok = (name, cond, extra = "") =>
  results.push(`${cond ? "[PASS]" : "[FAIL]"} ${name}${extra ? " — " + extra : ""}`);

// 1) doğru giriş
const good = await post("/api/auth/login", { username: "akin", password: "demo1234" });
ok("giriş: akin/demo1234 -> 200 + ok:true", good.status === 200 && good.body?.ok === true, `HTTP ${good.status} ${JSON.stringify(good.body)}`);
ok("giriş: ikiFaktör kapalı", good.body?.twoFactor === false, `twoFactor=${good.body?.twoFactor}`);
const cookie = (good.setCookie || "").split(";")[0];
ok("giriş: oturum çerezi döndü", Boolean(cookie), cookie ? cookie.slice(0, 40) + "..." : "yok");

// 2) yanlış şifre
const bad = await post("/api/auth/login", { username: "akin", password: "yanlis" });
ok("giriş: yanlış şifre -> 401", bad.status === 401, `HTTP ${bad.status}`);

// 3) eksik alan
const missing = await post("/api/auth/login", { username: "akin" });
ok("giriş: eksik şifre -> 400", missing.status === 400, `HTTP ${missing.status}`);

// 4) bilinmeyen kullanıcı
const unknown = await post("/api/auth/login", { username: "olmayan", password: "demo1234" });
ok("giriş: bilinmeyen kullanıcı -> 401", unknown.status === 401, `HTTP ${unknown.status}`);

// 5) çerezle korumalı sayfalar
if (cookie) {
  for (const p of ["/", "/users", "/transactions", "/operators", "/kyc", "/site-content"]) {
    const r = await get(p, cookie);
    ok(`sayfa ${p} -> 200`, r.status === 200, `HTTP ${r.status} len=${r.len}`);
  }
  // 6) çerez olmadan korumalı sayfa
  const noCookie = await get("/users");
  ok("çerezsiz /users -> yeniden yönlendirme/401", noCookie.status !== 200 || noCookie.text.includes("login"), `HTTP ${noCookie.status}`);
} else {
  results.push("[SKIP] çerez alınamadı, sayfa testleri atlandı");
}

console.log(results.join("\n"));
const failed = results.filter((r) => r.startsWith("[FAIL]")).length;
console.log(`\nSonuç: ${results.length - failed} PASS / ${failed} FAIL`);
process.exit(failed ? 1 : 0);
