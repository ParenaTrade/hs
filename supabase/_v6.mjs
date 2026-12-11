import net from "node:net";
import tls from "node:tls";
import pg from "pg";

const REF = "hytxbgyaevlglgrzduen";
const PW = process.env.SUPABASE_DB_PASSWORD || "CB9aUigEKft9lhvq";
const V6 = "2406:da18:1248:be02:0:b8bf:3e33:1a77";
const DBHOST = `db.${REF}.supabase.co`;

function tcp(host, port, family, label) {
  return new Promise((res) => {
    const s = net.connect({ host, port, family });
    const done = (m) => { s.destroy(); res(`${label}: ${m}`); };
    s.setTimeout(7000, () => done("TIMEOUT"));
    s.once("connect", () => done("CONNECTED"));
    s.once("error", (e) => done("ERR " + e.code));
  });
}

console.log(await tcp(V6, 5432, 6, "tcp6 db:5432"));
console.log(await tcp(DBHOST, 5432, 6, "tcp6 by-name db:5432"));

// TLS SNI kontrolü
await new Promise((res) => {
  const s = net.connect({ host: V6, port: 5432, family: 6 });
  s.setTimeout(7000, () => { s.destroy(); console.log("tls: TIMEOUT"); res(); });
  s.once("error", (e) => { console.log("tls: sock ERR " + e.code); res(); });
  s.once("connect", () => {
    const t = tls.connect({ socket: s, servername: DBHOST, rejectUnauthorized: false }, () => {
      console.log("tls: OK authorized=" + t.authorized + " proto=" + t.getProtocol());
      t.end(); s.destroy(); res();
    });
    t.on("error", (e) => { console.log("tls: ERR " + e.code + " " + e.message); s.destroy(); res(); });
  });
});

// Tam pg bağlantısı
async function tryPg(cfg, label) {
  const c = new pg.Client({ ...cfg, connectionTimeoutMillis: 8000, prepare: false });
  try {
    await c.connect();
    const { rows } = await c.query("select current_user u, current_database() d, version() v");
    const { rows: t } = await c.query(
      "select count(*)::int n from information_schema.tables where table_schema='public' and table_type='BASE TABLE'"
    );
    console.log(`>>> ${label} SUCCESS ${rows[0].u}/${rows[0].d} tables=${t[0].n}`);
    console.log("    " + rows[0].v.slice(0, 60));
    await c.end();
    return true;
  } catch (e) {
    console.log(`    ${label} FAIL ${e.code || ""} ${String(e.message).slice(0, 90)}`);
    await c.end().catch(() => {});
    return false;
  }
}

const base = { port: 5432, user: "postgres", password: PW, database: "postgres", ssl: { rejectUnauthorized: false, servername: DBHOST } };
await tryPg({ host: V6, ...base }, "direct-v6");
await tryPg({ host: DBHOST, family: 6, ...base }, "direct-v6-byname");

// Pooler hata mesajı (tanı)
const c2 = new pg.Client({
  host: "52.59.152.35", port: 6543, user: "postgres", password: PW, database: "postgres",
  ssl: { rejectUnauthorized: false, servername: `db.${REF}.supabase.com` },
  connectionTimeoutMillis: 7000, prepare: false,
});
try { await c2.connect(); console.log(">>> pooler SNI .com SUCCESS"); await c2.end(); }
catch (e) { console.log("pooler SNI .com ->", e.code, String(e.message).slice(0, 90)); await c2.end().catch(() => {}); }
