import { readFileSync } from "node:fs";
const BASE = "http://127.0.0.1:3000";
const r = await fetch(`${BASE}/api/auth/login`, {
  method: "POST", headers: { "Content-Type": "application/json" },
  body: JSON.stringify({ username: "akin", password: "demo1234" }),
});
const cookie = (r.headers.get("set-cookie") || "").split(";")[0];
const res = await fetch(`${BASE}/users`, { headers: { Cookie: cookie } });
const html = await res.text();
// istatistik kartlarını ve boş durumu göster
const stats = [...html.matchAll(/text-fg-muted">([^<]{1,40})<\/div><div class="mt-0\.5 text-lg[^>]*>([^<]{1,40})</g)]
  .map((m) => `${m[1]}: ${m[2].trim()}`);
console.log("HTTP", res.status);
console.log("İstatistik kartları:", JSON.stringify(stats, null, 1));
for (const marker of ["Kayıt bulunamadı", "üye bulunmuyor", "Boş", "Listede kayıt yok", "Sonuç yok", "uyeler yok"]) {
  if (html.includes(marker)) console.log("Boş durum metni bulundu:", marker);
}
const rows = (html.match(/<tr/g) || []).length;
console.log("tablo <tr> sayısı:", rows);
