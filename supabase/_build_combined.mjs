import { readFileSync, writeFileSync, readdirSync } from "node:fs";
import path from "node:path";

const dir = path.resolve(process.cwd(), "supabase/migrations");
const out = path.resolve(process.cwd(), "supabase/ALL-MIGRATIONS.sql");

const files = readdirSync(dir).filter((f) => f.endsWith(".sql")).sort();
const parts = [];
const issues = [];

for (const f of files) {
  const buf = readFileSync(path.join(dir, f));
  // UTF-8 doğrulaması
  const decoded = new TextDecoder("utf-8", { fatal: true }).decode(buf);
  const dollars = (decoded.match(/\$\$/g) || []).length;
  if (dollars % 2 !== 0) issues.push(`${f}: tek sayı $$ (${dollars})`);
  if (/\uFFFD/.test(decoded)) issues.push(`${f}: bozuk karakter (U+FFFD)`);
  parts.push(`-- >>>>>>>>>> ${f} <<<<<<<<<\n${decoded.trim()}\n`);
}

const combined = parts.join("\n");
writeFileSync(out, combined, "utf8");

// geri okuyup doğrula
const back = new TextDecoder("utf-8", { fatal: true }).decode(readFileSync(out));
const checks = {
  "UTF-8 temiz": !/\uFFFD/.test(back),
  "BOM yok": readFileSync(out)[0] !== 0xef,
  "Üyeler (TR)": back.includes("Üyeler") || back.includes("Üyeler"),
  "Gümüş (TR)": back.includes("Gümüş"),
  "operators seed": back.includes("'akin'"),
  "pg_trgm var": back.includes("pg_trgm"),
  "grants 0003": back.includes("alter default privileges"),
  "$$ çift": (back.match(/\$\$/g) || []).length % 2 === 0,
};

console.log("dosyalar:", files.join(", "));
console.log("boyut:", Buffer.byteLength(back, "utf8"), "bayt");
console.log("kontroller:");
for (const [k, v] of Object.entries(checks)) console.log(`  ${v ? "[ok]" : "[!!]"} ${k}`);
if (issues.length) {
  console.log("SORUNLAR:");
  issues.forEach((i) => console.log("  - " + i));
  process.exit(1);
}
console.log("yazıldı:", out);
