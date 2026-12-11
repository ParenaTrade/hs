import { readFileSync } from "node:fs";
import path from "node:path";

const file = path.resolve(process.cwd(), "supabase/ALL-MIGRATIONS.sql");
const sql = readFileSync(file, "utf8");

const mod = await import("pgsql-parser");
const parse = mod.parse || mod.parseQuery || mod.default?.parse || mod.default;
if (typeof parse !== "function") {
  console.log("mevcut exportlar:", Object.keys(mod));
  process.exit(2);
}

// Hata konumunu bulmak için dosyayı ifadelere bölüp tek tek de dene
const stmts = sql
  .split(/(?<=;)\s*(?=(?:--[^\n]*\n\s*)*(?:create|alter|drop|insert|grant|revoke|do|select|update|delete|set|comment)\b)/i)
  .map((s) => s.trim())
  .filter(Boolean);

let failed = 0;
for (let i = 0; i < stmts.length; i++) {
  const s = stmts[i];
  if (!s || /^--/.test(s)) continue;
  try {
    await parse(s);
  } catch (e) {
    failed++;
    const first = s.split("\n").filter((l) => l.trim() && !l.trim().startsWith("--"))[0] || "";
    console.log(`[HATA #${i}] ${e.message}`);
    console.log(`   ifade: ${first.trim().slice(0, 110)}`);
  }
}

// Tüm dosya tek seferde
let wholeOk = true;
try {
  const tree = await parse(sql);
  console.log(`\ntüm dosya: OK — ${Array.isArray(tree) ? tree.length : "?"} ifade ayrıştırıldı`);
} catch (e) {
  wholeOk = false;
  console.log("\ntüm dosya HATASI:", e.message);
}

console.log(`\nbölünmüş test: ${stmts.length} ifade, ${failed} hata`);
process.exit(failed === 0 && wholeOk ? 0 : 1);
