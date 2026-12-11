import pg from "pg";

const REF = "hytxbgyaevlglgrzduen";
const PW = process.env.SUPABASE_DB_PASSWORD || "CB9aUigEKft9lhvq";

const regions = [
  "us-east-1", "us-east-2", "us-west-1", "us-west-2",
  "eu-west-1", "eu-west-2", "eu-west-3", "eu-central-1", "eu-central-2",
  "eu-north-1", "eu-south-1", "eu-south-2",
  "ap-south-1", "ap-south-2", "ap-southeast-1", "ap-southeast-2",
  "ap-southeast-3", "ap-southeast-4", "ap-northeast-1", "ap-northeast-2", "ap-northeast-3",
  "ca-central-1", "ca-west-1", "sa-east-1", "me-central-1", "me-south-1",
  "af-south-1", "il-central-1", "mx-central-1", "us-gov-west-1",
];

async function tryOne(host, port, user) {
  const client = new pg.Client({
    host, port, user, password: PW, database: "postgres",
    ssl: { rejectUnauthorized: false },
    connectionTimeoutMillis: 6000,
    prepare: false,
  });
  try {
    await client.connect();
    const { rows } = await client.query("select current_user u, current_database() d");
    const { rows: t } = await client.query(
      "select count(*)::int n from information_schema.tables where table_schema='public' and table_type='BASE TABLE'"
    );
    return { ok: true, msg: `SUCCESS ${host} as ${user} -> ${rows[0].u}/${rows[0].d} publicTables=${t[0].n}` };
  } catch (e) {
    return { ok: false, msg: `${host} as ${user} -> ${e.code || ""} ${String(e.message).slice(0, 60)}` };
  } finally {
    await client.end().catch(() => {});
  }
}

const hits = [];
for (const r of regions) {
  const host = `aws-0-${r}.pooler.supabase.com`;
  const res = await tryOne(host, 6543, `postgres.${REF}`);
  const tenantMissing = /not found|ENOIDENTIFIER/i.test(res.msg);
  if (!tenantMissing) console.log((res.ok ? ">>> " : "    ") + res.msg);
  if (res.ok) hits.push(res.msg);
}

console.log("\nBULUNAN:", hits.length ? hits : "(hiçbiri)");
