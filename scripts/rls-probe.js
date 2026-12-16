// Salt-okunur RLS probe'u: anon anahtarla hassas tablolara erişim denemesi.
// 401/403 veya boş dizi = RLS koruyor; satır dönüyorsa RLS açık demektir.
const fs = require("fs");
const path = require("path");

const env = fs.readFileSync(path.join(__dirname, "..", ".env.local"), "utf8");
const pick = (k) => {
  const m = env.match(new RegExp(`^${k}=(.*)$`, "m"));
  return m ? m[1].trim().replace(/^["']|["']$/g, "") : "";
};
const URL = pick("NEXT_PUBLIC_SUPABASE_URL");
const ANON = pick("NEXT_PUBLIC_SUPABASE_ANON_KEY");

const TABLES = [
  "settings",
  "permission_templates",
  "support_tickets",
  "support_messages",
  "member_notifications",
  "risk_group_decisions",
  "operators",
  "members",
  "transactions",
  "bets",
  "verification_codes",
  "bonus_grants",
  "activity_logs",
  "operator_sessions",
];

(async () => {
  console.log(`anonKeyRole=${ANON.split(".")[1] ? Buffer.from(ANON.split(".")[1], "base64url").toString().slice(0, 80) : "?"}`);
  for (const t of TABLES) {
    try {
      const r = await fetch(`${URL}/rest/v1/${t}?select=*&limit=1`, {
        headers: { apikey: ANON, Authorization: `Bearer ${ANON}` },
      });
      const body2 = await r.text();
      let info;
      try {
        const j = JSON.parse(body2);
        info = Array.isArray(j) ? `rows=${j.length}` : `err:${j.code || j.message || "?"}`;
      } catch {
        info = "non-json";
      }
      // 200 = RLS politikası anon okumaya izin veriyor (satır sayısı önemli değil)
      const open = r.ok ? "  *** ANON-OPEN ***" : "";
      console.log(`${t} -> HTTP ${r.status} ${info}${open}`);
    } catch (e) {
      console.log(`${t} -> ERROR ${e.message}`);
    }
  }
})();
