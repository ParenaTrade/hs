#!/usr/bin/env node
/**
 * Heraklesbet — Supabase migration runner
 *
 * supabase/migrations/*.sql dosyalarını sırasıyla çalıştırır ve
 * uygulananları `schema_migrations` tablosuna kaydeder (idempotent).
 *
 * Kullanım:
 *   node supabase/migrate.mjs            # uygulanmamış migration'ları çalıştır
 *   node supabase/migrate.mjs --status   # durumu yazdır
 *   node supabase/migrate.mjs --reset    # schema_migrations kayıtlarını temizle (tablolar silinmez)
 *
 * Bağlantı bilgisi .env.local içindeki NEXT_PUBLIC_SUPABASE_URL /
 * SUPABASE_DB_PASSWORD değişkenlerinden okunur; yoksa Supabase proje
 * referansı üzerinden db.<ref>.supabase.co:5432 kullanılır.
 */
import pg from "pg";
import { readFileSync, readdirSync, existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, "..");
const migrationsDir = path.join(here, "migrations");

const args = process.argv.slice(2);
const FLAG = {
  status: args.includes("--status"),
  reset: args.includes("--reset"),
};

// ---------- ortam değişkenleri (.env.local) ----------
function loadEnv() {
  const out = {};
  const p = path.join(root, ".env.local");
  if (!existsSync(p)) return out;
  for (const line of readFileSync(p, "utf8").split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/i);
    if (!m) continue;
    out[m[1]] = m[2].replace(/^["']|["']$/g, "");
  }
  return out;
}

const env = loadEnv();
const supabaseUrl = env.NEXT_PUBLIC_SUPABASE_URL || "";
const ref = supabaseUrl.replace(/^https?:\/\//, "").split(".")[0];
const host = process.env.SUPABASE_DB_HOST || (ref ? `db.${ref}.supabase.co` : "");
const password =
  process.env.SUPABASE_DB_PASSWORD ||
  env.SUPABASE_DB_PASSWORD ||
  env.POSTGRES_PASSWORD ||
  "";
const user = process.env.SUPABASE_DB_USER || "postgres";
const database = process.env.SUPABASE_DB_NAME || "postgres";
const port = Number(process.env.SUPABASE_DB_PORT || 5432);

if (!host || !password) {
  console.error(
    "[migrate] Bağlantı bilgisi eksik.\n" +
      "  host    : " + (host || "(belirsiz — NEXT_PUBLIC_SUPABASE_URL yok)") + "\n" +
      "  password: " + (password ? "var" : "yok — .env.local içine SUPABASE_DB_PASSWORD=... ekleyin")
  );
  process.exit(1);
}

const config = {
  host,
  port,
  user,
  password,
  database,
  ssl: { rejectUnauthorized: false },
  connectionTimeoutMillis: 20000,
  statement_timeout: 120000,
};

function listMigrations() {
  if (!existsSync(migrationsDir)) return [];
  return readdirSync(migrationsDir)
    .filter((f) => f.endsWith(".sql"))
    .sort();
}

async function ensureMeta(client) {
  await client.query(`
    create table if not exists schema_migrations (
      version    text primary key,
      applied_at timestamptz not null default now(),
      checksum   text
    );
  `);
}

async function appliedSet(client) {
  const { rows } = await client.query("select version from schema_migrations order by 1");
  return new Set(rows.map((r) => r.version));
}

async function verify(client) {
  const { rows } = await client.query(`
    select table_name
      from information_schema.tables
     where table_schema = 'public' and table_type = 'BASE TABLE'
     order by 1
  `);
  const tables = rows.map((r) => r.table_name);
  const counts = {};
  for (const t of ["operators", "members", "transactions"]) {
    if (!tables.includes(t)) continue;
    const { rows: c } = await client.query(`select count(*)::int as n from ${t}`);
    counts[t] = c[0].n;
  }
  const { rows: ops } = await client.query(
    "select username, role, active from operators order by username"
  );
  console.log(`\n[verify] public şemasında ${tables.length} tablo:`);
  console.log("  " + tables.join(", "));
  console.log("[verify] satır sayıları:", JSON.stringify(counts));
  console.log("[verify] operatörler:", JSON.stringify(ops));
  return { tables, counts, ops };
}

async function main() {
  const files = listMigrations();
  if (!files.length) {
    console.error("[migrate] migrations klasöründe .sql dosyası yok:", migrationsDir);
    process.exit(1);
  }

  console.log(`[migrate] hedef: ${user}@${host}:${port}/${database}`);
  console.log(`[migrate] dosya sayısı: ${files.length}`);

  const client = new pg.Client(config);
  await client.connect();

  try {
    await ensureMeta(client);

    if (FLAG.reset) {
      await client.query("delete from schema_migrations");
      console.log("[migrate] --reset: schema_migrations temizlendi.");
    }

    const done = await appliedSet(client);
    if (FLAG.status) {
      for (const f of files) {
        console.log(`  ${done.has(f) ? "[x]" : "[ ]"} ${f}`);
      }
      return;
    }

    for (const file of files) {
      if (done.has(file)) {
        console.log(`[skip] ${file} (uygulanmış)`);
        continue;
      }
      const sql = readFileSync(path.join(migrationsDir, file), "utf8");
      const started = Date.now();
      console.log(`[run ] ${file} ...`);
      try {
        await client.query("begin");
        await client.query(sql);
        await client.query(
          "insert into schema_migrations (version, checksum) values ($1, $2) on conflict do nothing",
          [file, null]
        );
        await client.query("commit");
        console.log(`[ ok ] ${file} (${((Date.now() - started) / 1000).toFixed(1)}s)`);
      } catch (err) {
        await client.query("rollback").catch(() => {});
        console.error(`[FAIL] ${file}`);
        console.error("       " + (err.message || String(err)));
        if (err.position) console.error("       position:", err.position);
        if (err.detail) console.error("       detail:", err.detail);
        throw err;
      }
    }

    await verify(client);
    console.log("\n[migrate] TAMAMLANDI ✔");
  } finally {
    await client.end().catch(() => {});
  }
}

main().catch((err) => {
  console.error("\n[migrate] HATA:", err.message || err);
  process.exit(1);
});
