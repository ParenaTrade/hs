import { readFileSync } from "node:fs";
const BASE = "http://127.0.0.1:3000";
const env = {};
for (const line of readFileSync(".env.local", "utf8").split(/\r?\n/)) {
  const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/i);
  if (m) env[m[1]] = m[2].replace(/^["']|["']$/g, "");
}
const r = await fetch(`${BASE}/api/auth/login`, {
  method: "POST", headers: { "Content-Type": "application/json" },
  body: JSON.stringify({ username: "akin", password: "demo1234" }),
});
const cookie = (r.headers.get("set-cookie") || "").split(";")[0];

async function scan(path, markers) {
  const res = await fetch(`${BASE}${path}`, { headers: { Cookie: cookie } });
  const html = await res.text();
  console.log(`\n${path} -> HTTP ${res.status} (${html.length} bayt)`);
  for (const m of markers) {
    const i = html.indexOf(m);
    console.log(`   ${i >= 0 ? "[var ]" : "[yok]"} ${JSON.stringify(m)}`);
    if (i >= 0) console.log(`          ...${html.slice(Math.max(0, i - 70), i + 70).replace(/\s+/g, " ")}...`);
  }
}

await scan("/vip-levels", ["Bronz", "Gümüş", "Platin", "seviye", "VIP Seviyeleri"]);
await scan("/game-providers", ["Pragmatic", "Evolution", "sağlayıcı", "Sağlayıcı"]);
await scan("/users", ["Üye", "Toplam", "zzcrudtest01"]);
