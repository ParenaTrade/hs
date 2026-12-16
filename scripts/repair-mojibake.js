// DB site_content mojibake onarimi (CP1252/UTF-8 cift kodlama).
// Kullanim: node repair-mojibake.js          -> dry-run (rapor)
//           node repair-mojibake.js --apply  -> yazar
const fs = require("fs");

const ENV = "C:/Users/user/Desktop/pr/backoffice/.env.local";
const URL_BASE = "https://hytxbgyaevlglgrzduen.supabase.co";

const env = fs.readFileSync(ENV, "utf8");
const key = env
  .split(/\r?\n/)
  .find((l) => l.startsWith("SUPABASE_SERVICE_ROLE_KEY="))
  .split("=")
  .slice(1)
  .join("=")
  .trim()
  .replace(/^["']|["']$/g, "");

const H = { apikey: key, Authorization: `Bearer ${key}`, "Content-Type": "application/json" };
const APPLY = process.argv.includes("--apply");

// CP1252 0x80-0x9F karakter -> byte ters haritasi
const CP1252 = new Map([
  [0x20ac, 0x80], [0x201a, 0x82], [0x0192, 0x83], [0x201e, 0x84], [0x2026, 0x85],
  [0x2020, 0x86], [0x2021, 0x87], [0x02c6, 0x88], [0x2030, 0x89], [0x0160, 0x8a],
  [0x2039, 0x8b], [0x0152, 0x8c], [0x017d, 0x8e], [0x2018, 0x91], [0x2019, 0x92],
  [0x201c, 0x93], [0x201d, 0x94], [0x2022, 0x95], [0x2013, 0x96], [0x2014, 0x97],
  [0x02dc, 0x98], [0x2122, 0x99], [0x0161, 0x9a], [0x203a, 0x9b], [0x0153, 0x9c],
  [0x017e, 0x9e], [0x0178, 0x9f],
]);

// Bozulma izi: (1) Latin-1 yuksek harf marker'i C2-C5 (A-circumflex, A-umlaut,
// A-tilde, A-ring - Turkce metinde kullanilmaz), (2) yan yana iki "yuksek"
// karakter (Latin-1 80-FF veya CP1252 ozel sembol) - ancak HER IKISI de Turkce
// meşru yuksek harf ise (C-cedilla, O-umlaut, U-umlaut kucuk/buyuk -
// UTF-8'leri C3+byte oldugu icin bozulma artigi olamazlar) temiz sayilir.
// Yanlis-pozitif onlemi: "u-cedilla-c" ve "c-o-umlaut" gibi kelimeler.
const TURK_HIGH = new Set([0xc7, 0xd6, 0xdc, 0xe7, 0xf6, 0xfc]);
const SPECIAL = new Set([...CP1252.keys()]);
const isHigh = (cp) => (cp >= 0x80 && cp <= 0xff) || SPECIAL.has(cp);

function isSuspect(s) {
  const chars = [...s];
  for (let i = 0; i < chars.length; i++) {
    const cp = chars[i].codePointAt(0);
    if (cp >= 0xc2 && cp <= 0xc5) return true; // marker harfler
    if (!isHigh(cp)) continue;
    const prev = i > 0 ? chars[i - 1].codePointAt(0) : 0;
    const next = i + 1 < chars.length ? chars[i + 1].codePointAt(0) : 0;
    if (isHigh(prev) && !(TURK_HIGH.has(cp) && TURK_HIGH.has(prev))) return true;
    if (isHigh(next) && !(TURK_HIGH.has(cp) && TURK_HIGH.has(next))) return true;
  }
  return false;
}

function cp1252Bytes(s) {
  const out = [];
  for (const ch of s) {
    const cp = ch.codePointAt(0);
    if (cp <= 0xff && !CP1252.has(cp)) { out.push(cp); continue; }
    const b = CP1252.get(cp);
    if (b === undefined) {
      // CP1252'de olmayan >0xFF karakter: onceden dogru haline gelmis
      // Unicode (orn. I-with-dot, dotless-i, s-cedilla, g-breve) - UTF-8
      // bileseni olarak aynen gecir.
      for (const byte of Buffer.from(ch, "utf8")) out.push(byte);
      continue;
    }
    out.push(b);
  }
  return Buffer.from(out);
}

function repairOnce(s) {
  const bytes = cp1252Bytes(s);
  if (!bytes) return null;
  const dec = bytes.toString("utf8");
  if (dec.includes("\uFFFD")) return null; // gecerli UTF-8 degil
  return dec;
}

function repair(s) {
  let cur = s;
  let rounds = 0;
  while (isSuspect(cur) && rounds < 8) {
    const next = repairOnce(cur);
    if (next === null || next === cur) break; // UTF-8 kirik veya yaklasti
    cur = next;
    rounds++;
  }
  // residual: hala supheli kalani varsa (kismi onarim da olsa en iyisini dondur)
  return { value: cur, rounds, residual: isSuspect(cur) };
}

const stats = { scanned: 0, fixed: 0, rounds: 0, unchanged: 0, unresolved: 0 };
const samples = [];
const unresolved = [];

function walk(node, trail) {
  if (typeof node === "string") {
    stats.scanned++;
    if (isSuspect(node)) {
      const { value, rounds, residual } = repair(node);
      if (rounds === 0) {
        stats.unresolved++;
        if (unresolved.length < 20) unresolved.push(`${trail}: ${JSON.stringify(node).slice(0, 160)}`);
        return node; // hic onarilamadi - oldugu gibi birak
      }
      stats.fixed++;
      stats.rounds += rounds;
      if (residual) {
        stats.unresolved++;
        if (unresolved.length < 20) unresolved.push(`${trail} (kismi): ${JSON.stringify(value).slice(0, 160)}`);
      }
      if (samples.length < 60) samples.push(`${trail}\n    - ${JSON.stringify(node)}\n    + ${JSON.stringify(value)}`);
      return value;
    } else {
      stats.unchanged++;
    }
    return node;
  }
  if (Array.isArray(node)) return node.map((v, i) => walk(v, `${trail}[${i}]`));
  if (node && typeof node === "object") {
    const o = {};
    for (const [k, v] of Object.entries(node)) o[k] = walk(v, trail ? `${trail}.${k}` : k);
    return o;
  }
  return node;
}

(async () => {
  const res = await fetch(`${URL_BASE}/rest/v1/settings?select=key,value`, { headers: H });
  const rows = await res.json();
  console.log(`settings rows: ${rows.length}`);

  const changed = [];
  for (const row of rows) {
    const before = JSON.stringify(row.value);
    const fixed = walk(row.value, row.key);
    const after = JSON.stringify(fixed);
    if (before !== after) changed.push({ key: row.key, value: fixed, before: row.value });
  }

  console.log(`strings scanned=${stats.scanned} corrupted-fixed=${stats.fixed} clean=${stats.unchanged} unresolved=${stats.unresolved} total-rounds=${stats.rounds}`);
  if (unresolved.length) {
    console.log("\n--- COZULEMEYENLER ---");
    for (const u of unresolved) console.log("  " + u);
  }
  if (samples.length) {
    console.log("\n--- ornek onarimlar ---");
    for (const s of samples) console.log(s);
  }
  if (!changed.length) { console.log("\nDegisiklik yok."); return; }

  console.log(`\nDegisecek satirlar: ${changed.map((c) => c.key).join(", ")}`);
  if (!APPLY) { console.log("DRY-RUN - yazmak icin --apply"); return; }

  for (const c of changed) {
    const r = await fetch(`${URL_BASE}/rest/v1/settings?key=eq.${encodeURIComponent(c.key)}`, {
      method: "PATCH", headers: H, body: JSON.stringify({ value: c.value }),
    });
    console.log(`PATCH ${c.key} -> ${r.status}`);
  }

  // Dogrulama
  const v = await (await fetch(`${URL_BASE}/rest/v1/settings?key=eq.site_content&select=value`, { headers: H })).json();
  const sc = v[0] && v[0].value;
  if (sc && sc.iconCards) console.log("iconCards: " + sc.iconCards.map((c) => c.label).join(" | "));
  if (sc && sc.topLinks) console.log("topLinks: " + sc.topLinks.map((c) => c.label).join(" | "));
  if (sc && sc.footerCols) console.log("footer: " + sc.footerCols.map((c) => c.title).join(" | "));
})();
