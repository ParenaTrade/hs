import pg from "pg";
import dns from "node:dns";

const REF = "hytxbgyaevlglgrzduen";
const PW = process.env.SUPABASE_DB_PASSWORD || "CB9aUigEKft9lhvq";

async function doh(name, type) {
  const r = await fetch(
    `https://dns.google/resolve?name=${encodeURIComponent(name)}&type=${type}`,
    { headers: { accept: "application/dns-json" } }
  );
  const j = await r.json();
  return { status: j.Status, answer: (j.Answer || []).map((a) => a.data) };
}

console.log("db host AAAA (google):", JSON.stringify(await doh(`db.${REF}.supabase.co`, "AAAA")));
console.log("db host A    (google):", JSON.stringify(await doh(`db.${REF}.supabase.co`, "A")));

const regions = [
  "eu-central-1", "us-east-1", "us-west-1", "eu-west-1", "ap-southeast-1",
  "ap-northeast-1", "ap-southeast-2", "sa-east-1", "ca-central-1", "ap-south-1",
  "eu-north-1", "eu-west-2", "us-east-2", "ap-northeast-2", "eu-central-2",
];

async function attempt(host, ip, port, user, sni) {
  const client = new pg.Client({
    host: ip || host,
    port,
    user,
    password: PW,
    database: "postgres",
    ssl: { rejectUnauthorized: false, ...(sni ? { servername: sni } : {}) },
    connectionTimeoutMillis: 7000,
    prepare: false,
  });
  try {
    await client.connect();
    const { rows } = await client.query("select current_user u, current_database() d");
    const { rows: t } = await client.query(
      "select count(*)::int n from information_schema.tables where table_schema='public' and table_type='BASE TABLE'"
    );
    return `>>> SUCCESS host=${ip || host} sni=${sni || "-"} user=${user} -> ${rows[0].u}/${rows[0].d} tables=${t[0].n}`;
  } catch (e) {
    return `    ${ip || host} sni=${sni || "-"} user=${user} -> ${e.code || ""} ${String(e.message).slice(0, 55)}`;
  } finally {
    await client.end().catch(() => {});
  }
}

for (const region of regions) {
  const host = `aws-0-${region}.pooler.supabase.com`;
  let ip = null;
  try {
    const r = await dns.promises.lookup(host, { family: 4 });
    ip = r.address;
  } catch {}
  if (!ip) { console.log(`    ${host} -> DNS yok`); continue; }

  for (const sni of [`db.${REF}.supabase.com`, `db.${REF}.supabase.co`, null]) {
    const line = await attempt(host, ip, 6543, "postgres", sni);
    if (line.startsWith(">>>")) { console.log(line); process.exit(0); }
  }
}
console.log("\nHiçbiri başarılı olmadı.");
