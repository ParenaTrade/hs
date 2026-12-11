import pg from "pg";

const REF = "hytxbgyaevlglgrzduen";
const PW = process.env.SUPABASE_DB_PASSWORD || "CB9aUigEKft9lhvq";

const hosts = [
  `db.${REF}.supabase.com`,
  `db.${REF}.supabase.co`,
  `aws-0-eu-central-1.pooler.supabase.com`,
  `aws-0-us-east-1.pooler.supabase.com`,
  `aws-0-us-west-1.pooler.supabase.com`,
  `aws-0-ap-southeast-1.pooler.supabase.com`,
  `aws-0-eu-west-1.pooler.supabase.com`,
];
const users = ["postgres", `postgres.${REF}`];
const ports = [6543, 5432];

async function attempt(host, port, user) {
  const client = new pg.Client({
    host, port, user, password: PW, database: "postgres",
    ssl: { rejectUnauthorized: false },
    connectionTimeoutMillis: 7000,
    prepare: false,
  });
  const t = setTimeout(() => {}, 0);
  try {
    await client.connect();
    const { rows } = await client.query(
      "select current_user, current_database(), version()"
    );
    const { rows: t2 } = await client.query(
      "select count(*)::int n from information_schema.tables where table_schema='public' and table_type='BASE TABLE'"
    );
    return `OK   ${host}:${port} as ${user} -> ${rows[0].current_user}/${rows[0].current_database()} tables=${t2[0].n}`;
  } catch (e) {
    return `fail ${host}:${port} as ${user} -> ${e.code || ""} ${String(e.message).slice(0, 70)}`;
  } finally {
    clearTimeout(t);
    await client.end().catch(() => {});
  }
}

for (const h of hosts) {
  for (const p of ports) {
    for (const u of users) {
      console.log(await attempt(h, p, u));
    }
  }
}
