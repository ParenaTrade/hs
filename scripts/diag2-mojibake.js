// Kismi onarimda ART nerede hala eslesiyor?
const fs = require("fs");
const env = fs.readFileSync("C:/Users/user/Desktop/pr/backoffice/.env.local", "utf8");
const key = env
  .split(/\r?\n/)
  .find((l) => l.startsWith("SUPABASE_SERVICE_ROLE_KEY="))
  .split("=")
  .slice(1)
  .join("=")
  .trim()
  .replace(/^["']|["']$/g, "");

const CP = new Map([
  [0x20ac, 0x80], [0x201a, 0x82], [0x0192, 0x83], [0x201e, 0x84], [0x2026, 0x85],
  [0x2020, 0x86], [0x2021, 0x87], [0x02c6, 0x88], [0x2030, 0x89], [0x0160, 0x8a],
  [0x2039, 0x8b], [0x0152, 0x8c], [0x017d, 0x8e], [0x2018, 0x91], [0x2019, 0x92],
  [0x201c, 0x93], [0x201d, 0x94], [0x2022, 0x95], [0x2013, 0x96], [0x2014, 0x97],
  [0x02dc, 0x98], [0x2122, 0x99], [0x0161, 0x9a], [0x203a, 0x9b], [0x0153, 0x9c],
  [0x017e, 0x9e], [0x0178, 0x9f],
]);
const ART = new RegExp("[\\u00c2-\\u00c5]|[\\u0080-\\u00ff][\\u0080-\\u00ff]");

function cpBytes(s) {
  const out = [];
  for (const ch of s) {
    const cp = ch.codePointAt(0);
    if (cp <= 0xff && !CP.has(cp)) { out.push(cp); continue; }
    const b = CP.get(cp);
    if (b === undefined) { for (const x of Buffer.from(ch, "utf8")) out.push(x); continue; }
    out.push(b);
  }
  return Buffer.from(out);
}
function once(s) {
  const dec = cpBytes(s).toString("utf8");
  if (dec.includes("\uFFFD")) return null;
  return dec;
}
function repair(s) {
  let cur = s, rounds = 0;
  while (ART.test(cur) && rounds < 8) {
    const n = once(cur);
    if (n === null || n === cur) break;
    cur = n; rounds++;
  }
  return cur;
}

fetch("https://hytxbgyaevlglgrzduen.supabase.co/rest/v1/settings?key=eq.site_content&select=value", {
  headers: { apikey: key, Authorization: "Bearer " + key },
})
  .then((r) => r.json())
  .then((rows) => {
    const sc = rows[0].value;
    const targets = {
      lic: sc.footerLicense,
      p0: sc.infoPages[0].body,
      p2: sc.infoPages[2].body,
      p8: sc.infoPages[8].body,
    };
    for (const [name, str] of Object.entries(targets)) {
      const fixed = repair(str);
      const m = ART.exec(fixed);
      if (!m) { console.log(name + ": CLEAN"); continue; }
      const i = m.index;
      console.log(
        name + " residual at " + i + ": " +
          JSON.stringify(fixed.slice(Math.max(0, i - 40), i + 40)) +
          " | match=" + JSON.stringify(m[0]) +
          " codes=" + [...m[0]].map((c) => c.codePointAt(0).toString(16)).join(",")
      );
    }
  });
