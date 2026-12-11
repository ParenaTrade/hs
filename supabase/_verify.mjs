const REF = "hytxbgyaevlglgrzduen";
const BASE = `https://${REF}.supabase.co`;
const env = {};
for (const line of (await import("node:fs")).readFileSync(".env.local", "utf8").split(/\r?\n/)) {
  const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/i);
  if (m) env[m[1]] = m[2].replace(/^["']|["']$/g, "");
}
const SVC = env.SUPABASE_SERVICE_ROLE_KEY;
const ANON = env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

async function rest(key, path) {
  const r = await fetch(`${BASE}/rest/v1/${path}`, {
    headers: { apikey: key, Authorization: `Bearer ${key}`, Accept: "application/json" },
  });
  const text = await r.text();
  let body;
  try { body = JSON.parse(text); } catch { body = text.slice(0, 200); }
  return { status: r.status, body };
}

// 1) PostgREST'in gördüğü tablolar
const root = await rest(SVC, "");
const tables = root.body && typeof root.body === "object" && root.body.paths
  ? Object.keys(root.body.paths).map((p) => p.replace(/^\//, "")).filter((p) => !p.includes("/"))
  : [];
console.log(`[1] service_role ile açılan tablolar (${tables.length}):`);
console.log("    " + tables.join(", "));

// 2) seed
const ops = await rest(SVC, "operators?select=username,email,full_name,role,team,active&order=username");
console.log(`\n[2] operators (${ops.status}):`, JSON.stringify(ops.body, null, 1));

// 3) sayaçlar
for (const t of ["members", "transactions", "activity_logs", "vip_levels", "payment_methods", "game_providers"]) {
  if (!tables.includes(t)) { console.log(`[3] ${t}: YOK`); continue; }
  const r = await rest(SVC, `${t}?select=*&limit=1`);
  const hdr = r.status;
  let n = "?";
  try {
    const rr = await fetch(`${BASE}/rest/v1/${t}?select=*`, {
      headers: { apikey: SVC, Authorization: `Bearer ${svcB()}`, Prefer: "count=exact", Range: "0-0" },
    });
    n = (rr.headers.get("content-range") || "").split("/")[1] || "?";
  } catch {}
  console.log(`[3] ${t}: HTTP ${hdr}, toplam=${n}`);
}

function svcB() { return SVC; }

// 4) RLS: anon key ile operators'a erişim (0 satır beklenir)
const anonOps = await rest(ANON, "operators?select=username");
console.log(`\n[4] anon key -> operators: HTTP ${anonOps.status}, satır=${Array.isArray(anonOps.body) ? anonOps.body.length : JSON.stringify(anonOps.body)}`);

// 5) RLS: anon -> members
const anonMem = await rest(ANON, "members?select=id");
console.log(`[5] anon key -> members: HTTP ${anonMem.status}, satır=${Array.isArray(anonMem.body) ? anonMem.body.length : JSON.stringify(anonMem.body)}`);
