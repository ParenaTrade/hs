import pg from "pg";
import dns from "node:dns";

const REF = "hytxbgyaevlglgrzduen";
const PW = process.env.SUPABASE_DB_PASSWORD || "CB9aUigEKft9lhvq";

async function one(host, user, sni, port = 6543) {
  const c = new pg.Client({
    host, port, user, password: PW, database: "postgres",
    ssl: { rejectUnauthorized: false, ...(sni ? { servername: sni } : {}) },
    connectionTimeoutMillis: 7000, prepare: false,
  });
  try {
    await c.connect();
    const { rows } = await c.query("select current_user u, current_database() d");
    const { rows: t } = await c.query(
      "select count(*)::int n from information_schema.tables where table_schema='public' and table_type='BASE TABLE'"
    );
    return `>>> SUCCESS ${host} user=${user} sni=${sni || "-"} -> ${rows[0].u}/${rows[0].d} tables=${t[0].n}`;
  } catch (e) {
    return `    ${host} user=${user} sni=${sni || "-"} -> ${e.code || "?"} ${String(e.message).replace(/\n/g, " ").slice(0, 80)}`;
  } finally {
    await c.end().catch(() => {});
  }
}

const regions = ["eu-central-1", "us-east-1", "eu-west-1", "ap-southeast-1", "us-west-2", "ap-northeast-1"];
const combos = [
  [`postgres.${REF}`, `db.${REF}.supabase.com`],
  [`postgres.${REF}`, `db.${REF}.supabase.co`],
  ["postgres", `db.${REF}.supabase.com`],
  ["postgres", `db.${REF}.supabase.co`],
  [REF, null],
  [`postgres.${REF}`, null],
];

for (const r of regions) {
  const host = `aws-0-${r}.pooler.supabase.com`;
  let ip;
  try { ip = (await dns.promises.lookup(host, { family: 4 })).address; } catch { console.log("dns fail", host); continue; }
  for (const [u, sni] of combos) {
    const line = await one(ip, u, sni);
    if (line.startsWith(">>>")) { console.log(line); process.exit(0); }
    console.log(line);
  }
}
