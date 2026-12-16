// settings tablosunun anon okumasında hangi kolonlar görünüyor? (salt okunur)
const fs = require("fs");
const path = require("path");
const env = fs.readFileSync(path.join(__dirname, "..", ".env.local"), "utf8");
const pick = (k) => {
  const m = env.match(new RegExp(`^${k}=(.*)$`, "m"));
  return m ? m[1].trim().replace(/^["']|["']$/g, "") : "";
};
const U = pick("NEXT_PUBLIC_SUPABASE_URL");
const A = pick("NEXT_PUBLIC_SUPABASE_ANON_KEY");
fetch(`${U}/rest/v1/settings?select=*&limit=3`, {
  headers: { apikey: A, Authorization: `Bearer ${A}` },
})
  .then((r) => r.json())
  .then((j) => {
    if (!Array.isArray(j)) return console.log("NOT ARRAY", JSON.stringify(j));
    console.log(`rows=${j.length}`);
    j.forEach((row, i) => {
      console.log(`-- row ${i} --`);
      for (const [k, v] of Object.entries(row)) {
        const s = typeof v === "string" ? v : JSON.stringify(v);
        console.log(`  ${k} = ${s.slice(0, 200)}`);
      }
    });
  })
  .catch((e) => console.log("ERR", e.message));
