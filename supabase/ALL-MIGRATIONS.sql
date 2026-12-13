-- ============================================================
-- 0000_reset.sql
-- Tekrar çalıştırılabilirlik: migration önceki denemeden
-- kısmen uygulanmışsa temiz başlangıç sağlar.
-- (Proje yeni ve public şeması yalnızca bu migration'ın
--  nesnelerinden oluşuyor; veri kaybı yoktur.)
-- ============================================================

do $$
declare r record;
begin
  -- önce tetikleyici/ilişki bağımlı nesnelerle birlikte tablolar
  for r in select tablename from pg_tables where schemaname = 'public'
  loop
    execute format('drop table if exists public.%I cascade', r.tablename);
  end loop;

  -- enum tipler (tablolar düştükten sonra serbest kalır)
  for r in
    select t.typname
      from pg_type t
      join pg_namespace n on n.oid = t.typnamespace
     where n.nspname = 'public' and t.typtype = 'e'
  loop
    execute format('drop type if exists public.%I cascade', r.typname);
  end loop;

  -- migration'ın kendi fonksiyonu
  execute 'drop function if exists public.set_updated_at() cascade';
end $$;

-- Önceki denemelerin kayıt tablosu (varsa)
drop table if exists public.schema_migrations cascade;


-- ============================================================
-- Lacostebet Backoffice — 0001_init.sql
-- Supabase (PostgreSQL 15+) şeması
-- Modüller: Üyeler, Finans, KYC, Oyun & Bahis, Pazarlama, Sistem
-- ============================================================

-- ---------- Yardımcılar ----------
create extension if not exists "pgcrypto";

-- Arama (trigram) indeksleri için: members_username_trgm_idx, games_name_idx
do $$
begin
  if not exists (select 1 from pg_extension where extname = 'pg_trgm') then
    begin
      create extension pg_trgm with schema extensions;
    exception when others then
      create extension pg_trgm;
    end;
  end if;
end $$;

create or replace function set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- ============================================================
-- SİSTEM: Operatörler (admin kullanıcıları)
-- ============================================================
create type operator_role as enum ('admin', 'finance', 'support', 'marketing', 'viewer');

create table operators (
  id            uuid primary key default gen_random_uuid(),
  username      text not null unique,
  email         text not null unique,
  full_name     text not null,
  password_hash text not null,
  role          operator_role not null default 'viewer',
  team          text not null default 'Admin',      -- Finans | Admin | Canlı | Call
  totp_secret   text,
  totp_enabled  boolean not null default false,
  active        boolean not null default true,
  last_login_at timestamptz,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);
create trigger operators_updated_at before update on operators
  for each row execute function set_updated_at();

-- Açık oturumlar (Güvenlik sayfası)
create table operator_sessions (
  id          uuid primary key default gen_random_uuid(),
  operator_id uuid not null references operators(id) on delete cascade,
  device      text,
  ip          inet,
  user_agent  text,
  created_at  timestamptz not null default now(),
  last_seen_at timestamptz not null default now(),
  revoked_at  timestamptz
);
create index operator_sessions_operator_idx on operator_sessions(operator_id, last_seen_at desc);

-- ============================================================
-- ÜYELER
-- ============================================================
create type member_status as enum ('active', 'suspended', 'deleted');
create type verification_status as enum ('unverified', 'pending', 'verified', 'rejected');

create table members (
  id             uuid primary key default gen_random_uuid(),
  username       text not null unique,
  email          text,
  phone          text,
  tckn           text,
  first_name     text,
  last_name      text,
  password_hash  text not null,
  status         member_status not null default 'active',
  verification   verification_status not null default 'unverified',
  balance        numeric(18,2) not null default 0,
  vip_code       text,                              -- vip_levels.code
  referral_of    uuid references members(id),
  country        text,
  locale         text default 'tr',
  notes          text,
  tags           text[] not null default '{}',      -- Yeni Üye | Yüksek Risk | Düşük Risk | Bonus Kısıtlı
  restrictions   jsonb not null default '{}'::jsonb, -- {deposit:false, withdrawal:false, bonus:true}
  is_online      boolean not null default false,
  last_login_at  timestamptz,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);
create index members_status_idx on members(status);
create index members_created_idx on members(created_at desc);
create index members_balance_idx on members(balance desc);
create index members_tags_idx on members using gin (tags);
create index members_username_trgm_idx on members using gin (username gin_trgm_ops);
create trigger members_updated_at before update on members
  for each row execute function set_updated_at();

-- IP / fingerprint eşleşmeleri (Çoklu Hesap sayfası)
create table member_devices (
  id           uuid primary key default gen_random_uuid(),
  member_id    uuid not null references members(id) on delete cascade,
  ip           inet,
  fingerprint  text,
  user_agent   text,
  last_seen_at timestamptz not null default now(),
  unique (member_id, ip, fingerprint)
);
create index member_devices_ip_idx on member_devices(ip);
create index member_devices_fp_idx on member_devices(fingerprint);

-- Giriş geçmişi (Risk & Üye detay)
create table member_logins (
  id          uuid primary key default gen_random_uuid(),
  member_id   uuid not null references members(id) on delete cascade,
  ip          inet,
  fingerprint text,
  success     boolean not null default true,
  created_at  timestamptz not null default now()
);
create index member_logins_member_idx on member_logins(member_id, created_at desc);

-- ============================================================
-- FİNANS
-- ============================================================
create type txn_type as enum ('deposit', 'withdrawal', 'balance_correction', 'bonus_grant', 'bet_settlement');
create type txn_status as enum ('pending', 'approved', 'rejected');

create table transactions (
  id           uuid primary key default gen_random_uuid(),
  member_id    uuid not null references members(id),
  type         txn_type not null,
  status       txn_status not null default 'pending',
  asset        text not null default 'TRY',         -- TRY | USDT | BTC ...
  amount       numeric(18,2) not null,              -- varlık tutarı
  try_amount   numeric(18,2),                       -- TRY karşılığı
  provider     text,                                -- LacosPay | LacosCrypto | manual | bank
  provider_ref text,
  meta         jsonb not null default '{}'::jsonb,
  decided_by   uuid references operators(id),
  decided_at   timestamptz,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);
create index transactions_member_idx on transactions(member_id, created_at desc);
create index transactions_type_status_idx on transactions(type, status, created_at desc);
create index transactions_created_idx on transactions(created_at desc);
create trigger transactions_updated_at before update on transactions
  for each row execute function set_updated_at();

-- Oyuncuya görünen ödeme yöntemleri
create table payment_methods (
  id           uuid primary key default gen_random_uuid(),
  label        text not null,
  slug         text not null unique,
  kind         text not null,                       -- bank | crypto | manual | auto_provider
  direction    text not null default 'both',        -- deposit | withdrawal | both
  provider     text,                                -- LacosPay | LacosCrypto
  min_amount   numeric(18,2) default 0,
  max_amount   numeric(18,2),
  is_anonymous boolean default false,
  active       boolean not null default true,
  sort_order   int not null default 0,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);
create trigger payment_methods_updated_at before update on payment_methods
  for each row execute function set_updated_at();

-- IBAN havuzu
create table iban_accounts (
  id         uuid primary key default gen_random_uuid(),
  label      text not null,
  holder     text not null,
  iban       text not null,
  bank       text not null,
  min_amount numeric(18,2) default 0,
  max_amount numeric(18,2),
  active     boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger iban_accounts_updated_at before update on iban_accounts
  for each row execute function set_updated_at();

-- Günlük çekim limitleri
create table withdrawal_limits (
  id                 uuid primary key default gen_random_uuid(),
  window_hours       int not null default 24,
  site_max_per_window numeric(18,2) not null default 0,
  member_max_per_window numeric(18,2) not null default 0,
  min_last_deposit   numeric(18,2) default 0,
  max_per_window     numeric(18,2) default 0,
  applies_to         text not null default 'all',   -- all | provider slug
  active             boolean not null default true,
  updated_at         timestamptz not null default now()
);

-- ============================================================
-- KYC / ONAY KODLARI
-- ============================================================
create type kyc_status as enum ('pending', 'approved', 'rejected');

create table kyc_documents (
  id          uuid primary key default gen_random_uuid(),
  member_id   uuid not null references members(id) on delete cascade,
  doc_type    text not null,                        -- Kimlik Ön | Kimlik Arka | Pasaport | Selfie | Adres
  file_path   text not null,                        -- Supabase Storage yolu
  status      kyc_status not null default 'pending',
  reject_reason text,
  reviewed_by uuid references operators(id),
  reviewed_at timestamptz,
  created_at  timestamptz not null default now()
);
create index kyc_documents_status_idx on kyc_documents(status, created_at desc);

create table verification_codes (
  id         uuid primary key default gen_random_uuid(),
  member_id  uuid references members(id) on delete cascade,
  contact    text not null,                         -- e-posta veya telefon
  code       text not null,
  purpose    text not null,                         -- signup | password_reset | email_verify | phone_verify
  used       boolean not null default false,
  expires_at timestamptz not null,
  ip         inet,
  created_at timestamptz not null default now()
);
create index verification_codes_contact_idx on verification_codes(contact, created_at desc);

-- ============================================================
-- OYUN & BAHİS
-- ============================================================
create type bet_status as enum ('pending', 'won', 'lost', 'cashout', 'cancelled');

create table game_providers (
  id          uuid primary key default gen_random_uuid(),
  name        text not null unique,                 -- Nexus | Veritral | Klon (Casino7) | Drakon
  slug        text not null unique,
  categories  text[] not null default '{}',         -- Slot | Canlı Casino ...
  active      boolean not null default true,
  last_sync_at timestamptz,
  created_at  timestamptz not null default now()
);

create table games (
  id          uuid primary key default gen_random_uuid(),
  name        text not null,
  code        text not null,                        -- sağlayıcı oyun kodu
  provider_id uuid references game_providers(id),
  aggregator  text,
  category    text not null default 'Slot',
  active      boolean not null default true,
  priority    int not null default 0,
  added_at    timestamptz not null default now(),
  last_sync_at timestamptz,
  unique (provider_id, code)
);
create index games_name_idx on games using gin (name gin_trgm_ops);

create table bets (
  id           uuid primary key default gen_random_uuid(),
  member_id    uuid not null references members(id),
  kind         text not null default 'casino',      -- sports | casino
  provider     text,
  game_name    text,
  game_code    text,
  market       text,                                -- spor: maç/pazar
  selection    text,                                -- MS1 / MS2 ...
  stake        numeric(18,2) not null default 0,
  odds         numeric(12,2),
  payout       numeric(18,2) not null default 0,
  status       bet_status not null default 'pending',
  round_id     text,
  created_at   timestamptz not null default now()
);
create index bets_member_idx on bets(member_id, created_at desc);
create index bets_kind_status_idx on bets(kind, status, created_at desc);
create index bets_market_idx on bets(kind, market, created_at) where kind = 'sports';
create index bets_game_idx on bets(game_code, created_at);

-- ============================================================
-- PAZARLAMA
-- ============================================================
create type promo_type as enum ('welcome', 'deposit', 'threshold', 'loss', 'manual', 'trial');

create table promotions (
  id               uuid primary key default gen_random_uuid(),
  code             text not null unique,
  name             text not null,
  type             promo_type not null default 'manual',
  description      text,                            -- markdown
  image_url        text,
  bonus_rule       text not null,                   -- "%100 (max ₺10.000,00)"
  casino_turnover  text,                            -- "2x Bonus"
  sports_turnover  text,                            -- "10x Bonus"
  min_deposit      numeric(18,2),
  max_bonus        numeric(18,2),
  active           boolean not null default true,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);
create trigger promotions_updated_at before update on promotions
  for each row execute function set_updated_at();

-- Kod girerek alınan bonuslar (normal promosyon listesinden ayrı)
create table bonus_codes (
  id            uuid primary key default gen_random_uuid(),
  code          text not null unique,
  name          text not null,
  promotion_id  uuid references promotions(id),
  bonus_amount  numeric(18,2) not null default 0,
  casino_turnover text,
  sports_turnover text,
  conditions    text[] not null default '{}',       -- "E-posta doğrulama", "Yeni üye"
  active        boolean not null default true,
  created_at    timestamptz not null default now()
);

-- Bonus kullanım kayıtları (Deneme Bonusu Paneli, üye detay Bonuslar sekmesi)
create table bonus_grants (
  id             uuid primary key default gen_random_uuid(),
  member_id      uuid not null references members(id),
  promotion_id   uuid references promotions(id),
  bonus_code_id  uuid references bonus_codes(id),
  source         text not null default 'promotion', -- promotion | code | trial | manual
  granted_amount numeric(18,2) not null default 0,
  balance        numeric(18,2) not null default 0,
  turns_used     int not null default 0,
  status         text not null default 'active',    -- active | completed | forfeited
  granted_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);
create index bonus_grants_member_idx on bonus_grants(member_id, granted_at desc);
create trigger bonus_grants_updated_at before update on bonus_grants
  for each row execute function set_updated_at();

-- VIP seviyeleri
create table vip_levels (
  id                  uuid primary key default gen_random_uuid(),
  code                text not null unique,         -- BRONZ | GÜMÜŞ | ALTIN ...
  name_tr             text not null,
  name_en             text,
  name_he             text,
  turnover_threshold  numeric(18,2) not null default 0,
  sort_order          int not null default 0
);

-- Ortaklık komisyon talepleri
create type referral_status as enum ('requested', 'paid', 'reset');

create table referral_claims (
  id           uuid primary key default gen_random_uuid(),
  member_id    uuid not null references members(id),
  period       text not null,                       -- "2026-12"
  amount       numeric(18,2) not null default 0,
  status       referral_status not null default 'requested',
  requested_at timestamptz not null default now(),
  paid_at      timestamptz,
  unique (member_id, period)
);

-- ============================================================
-- KAZI KAZAN
-- ============================================================
create table scratch_config (
  id               uuid primary key default gen_random_uuid(),
  active           boolean not null default false,
  min_deposit      numeric(18,2) not null default 0,
  win_chance       numeric(6,3) not null default 0, -- %
  updated_at       timestamptz not null default now()
);

create table scratch_prizes (
  id            uuid primary key default gen_random_uuid(),
  prize_key     text not null unique,
  label         text not null,
  amount        numeric(18,2) not null default 0,
  win_weight    int not null default 0,
  display_weight int not null default 0,
  color         text default '#008951',
  is_grand      boolean not null default false,
  active        boolean not null default true,
  sort_order    int not null default 0
);

create table scratch_tickets (
  id           uuid primary key default gen_random_uuid(),
  serial       text not null unique,                -- GB-4951213
  member_id    uuid not null references members(id),
  prize_id     uuid references scratch_prizes(id),
  status       text not null default 'pending',     -- pending | scratched | expired
  source       text not null default 'deposit',     -- deposit | manual
  created_at   timestamptz not null default now(),
  scratched_at timestamptz
);
create index scratch_tickets_member_idx on scratch_tickets(member_id, created_at desc);

-- ============================================================
-- SİSTEM: Aktivite logları (her operatör işlemi)
-- ============================================================
create table activity_logs (
  id          uuid primary key default gen_random_uuid(),
  team        text not null default 'Admin',        -- Finans | Admin | Canlı | Call
  operator_id uuid references operators(id),
  operator    text not null,                        -- kullanıcı adı (anlık)
  action      text not null,                        -- withdrawal.approve | balance.correction ...
  summary     text not null,
  target      text,                                 -- üye adı veya id
  created_at  timestamptz not null default now()
);
create index activity_logs_created_idx on activity_logs(created_at desc);
create index activity_logs_team_idx on activity_logs(team, created_at desc);

-- ============================================================
-- ROLLER (RLS) — Supabase Auth kullanıcıları operators ile eşleşir
-- ============================================================
alter table operators enable row level security;
alter table operator_sessions enable row level security;
alter table members enable row level security;
alter table member_devices enable row level security;
alter table member_logins enable row level security;
alter table transactions enable row level security;
alter table payment_methods enable row level security;
alter table iban_accounts enable row level security;
alter table withdrawal_limits enable row level security;
alter table kyc_documents enable row level security;
alter table verification_codes enable row level security;
alter table game_providers enable row level security;
alter table games enable row level security;
alter table bets enable row level security;
alter table promotions enable row level security;
alter table bonus_codes enable row level security;
alter table bonus_grants enable row level security;
alter table vip_levels enable row level security;
alter table referral_claims enable row level security;
alter table scratch_config enable row level security;
alter table scratch_prizes enable row level security;
alter table scratch_tickets enable row level security;
alter table activity_logs enable row level security;

-- Tüm tablolarda RLS enabled ve politika tanımlı değil.
-- Bu, "policy yoksa erişim yok" demektir:
--   - anon / authenticated  -> erişemez
--   - service_role          -> RLS'i bypass eder (sunucu tarafı kullanır)
-- İleride authenticated kullanıcıya izin verilecekse policy eklenir.
do $$
declare t text;
begin
  for t in
    select tablename from pg_tables where schemaname = 'public'
  loop
    execute format('revoke all on public.%I from anon;', t);
    execute format('revoke all on public.%I from authenticated;', t);
  end loop;
end $$;

-- ============================================================
-- SEED
-- ============================================================
insert into vip_levels (code, name_tr, name_en, name_he, turnover_threshold, sort_order) values
  ('BRONZ',   'Bronz',   'Bronze',   'ברונזה',   0,       1),
  ('GUMUS',   'Gümüş',   'Silver',   'כסף',      10000,   2),
  ('ALTIN',   'Altın',   'Gold',     'זהב',      50000,   3),
  ('ELMAS',   'Elmas',   'Diamond',  'יהלום',    250000,  4),
  ('PLATIN',  'Platin',  'Platinum', 'פלטינה',   1000000, 5);

insert into game_providers (name, slug, categories) values
  ('Nexus',         'nexus',      '{Slot,Canlı Casino}'),
  ('Veritral',      'veritral',   '{Slot}'),
  ('Klon (Casino7)','klon',       '{Slot}'),
  ('Drakon',        'drakon',     '{Slot,Canlı Casino}');

insert into scratch_config (active, min_deposit, win_chance) values (false, 100, 12.5);

insert into withdrawal_limits (window_hours, site_max_per_window, member_max_per_window, min_last_deposit, max_per_window)
values (24, 500000, 100000, 0, 100000);


-- ============================================================
-- 0002_seed_operator.sql
-- İlk admin operatörünü oluşturur.
-- Kullanım: SQL Editor'de çalıştırın; şifreyi değiştirin!
-- Şifre biçimi: scrypt$<salt-hex>$<hash-hex>
-- Yerel üretim: node -e "const{scryptSync}=require('crypto');const s=require('crypto').randomBytes(16).toString('hex');console.log('scrypt$'+s+'$'+scryptSync('DEGISIR',s,64).toString('hex'))"
-- ============================================================

insert into operators (username, email, full_name, password_hash, role, team, active)
values (
  'akin',
  'akin@lacostebet.com',
  'Akın DOGRU',
  -- Şifre: demo1234  (üretimde MUTLAKA değiştirin)
  'scrypt$c0ed3ba5fb36419e1c8e65b52cc7c1f9$fe48cfc88387207b143c750b76429b100a6b6742a507f17dedef7b07d9eabd751f6c71c1d815413d26aa220a321247ac719b0c0ea487b3f7a0a021b80a1e41db',
  'admin',
  'Admin',
  true
)
on conflict (username) do nothing;


-- ============================================================
-- 0003_grants.sql
-- Supabase REST (PostgREST) ve service_role için yetkiler.
--
-- 0001_init.sql içindeki DO bloğu anon/authenticated için
-- tüm tablo yetkilerini geri alır (RLS açık, policy yok).
-- Burada SADECE sunucu tarafının kullandığı roller yetkilendirilir:
--   postgres, service_role (BYPASSRLS)
--
-- NOT: PostgreSQL'de "GRANT ... ON ALL TYPES IN SCHEMA" diye bir
-- sözdizimi YOKTUR; enum tipler tek tek USAGE ile verilir.
-- ============================================================

grant usage on schema public to postgres, service_role;

grant all on all tables    in schema public to postgres, service_role;
grant all on all sequences in schema public to postgres, service_role;
grant all on all functions in schema public to postgres, service_role;

-- 0001'de oluşturulan enum tipleri
grant usage on type public.operator_role       to postgres, service_role;
grant usage on type public.member_status       to postgres, service_role;
grant usage on type public.verification_status to postgres, service_role;
grant usage on type public.txn_type            to postgres, service_role;
grant usage on type public.txn_status          to postgres, service_role;
grant usage on type public.kyc_status          to postgres, service_role;
grant usage on type public.bet_status          to postgres, service_role;
grant usage on type public.promo_type          to postgres, service_role;
grant usage on type public.referral_status     to postgres, service_role;

-- Bu migration'dan sonra oluşacak tablolar için de geçerli olsun
alter default privileges in schema public grant all on tables    to postgres, service_role;
alter default privileges in schema public grant all on sequences to postgres, service_role;
alter default privileges in schema public grant all on functions to postgres, service_role;


-- ============================================================
-- 0004 — Oyuncu (üye) kayıt alanları + telefon doğrulama
-- Betkom tarzı 3 adımlı kayıt akışı için gereken kolonlar.
-- Yeniden çalıştırılabilir: ALTER ... IF NOT EXISTS / DO blokları.
-- ============================================================

-- 1) Üyelik formu alanları (Adım 2)
alter table members add column if not exists city         text;
alter table members add column if not exists birth_date   date;
alter table members add column if not exists gender       text;   -- male | female | other
alter table members add column if not exists promo_code   text;   -- kayıt anındaki promosyon kodu

-- 2) Telefon doğrulama durumu (Adım 3 — SMS aktivasyon)
alter table members add column if not exists phone_verified       boolean not null default false;
alter table members add column if not exists phone_verified_at   timestamptz;

-- 3) KYC durumu panelde "doğrulandı" olarak kullanılır (verification enum'u zaten var)
--    Kimlik ön/arka görüntüleri kyc_documents tablosunda tutulur.

-- 4) Arama/ listeleme kolaylığı
create index if not exists members_phone_idx  on members(phone);
create index if not exists members_email_idx  on members(email);
create index if not exists members_created_at_idx on members(created_at desc);

-- 5) Telefon doğrulama sorguları için index
create index if not exists verification_codes_purpose_idx
  on verification_codes(purpose, contact, created_at desc);

-- 6) Yeni üye eklendiğinde varsayılan VIP kodu (en düşük seviye) — vip_levels tablosu varsa
do $$
begin
  if exists (select 1 from information_schema.tables where table_schema='public' and table_name='vip_levels') then
    update members m
      set vip_code = coalesce(m.vip_code, v.code)
      from vip_levels v
      where m.vip_code is null
        and v.code is not null
        and v.sort_order = (select min(sort_order) from vip_levels where code is not null);
  end if;
end $$;


-- ============================================================
-- 0005 — Admin modülleri için eksik tablolar ve kolonlar
--   * settings              → SMTP / SMS / doğrulama / telegram / mobil / site içeriği
--   * permission_templates  → yetki şablonları
--   * support_tickets / support_messages → destek talepleri
--   * members.tron_wallet   → oyuncu cüzdan adresleri (/wallets)
--   * scratch_config kolonları (bilet fiyatı / günlük limit)
--   * risk türetmeleri için indeksler
-- Yeniden çalıştırılabilir: IF NOT EXISTS / DO blokları.
-- ============================================================

-- ── 1) settings (anahtar / değer) ─────────────────────────────
create table if not exists settings (
  key        text primary key,
  value      jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now(),
  updated_by text
);

alter table settings enable row level security;
drop policy if exists "service_all_settings" on settings;
create policy "service_all_settings" on settings
  for all using (true) with check (true);

-- Varsayılan anahtarlar (mevcut değerler korunur)
insert into settings (key, value) values
  ('smtp',        '{"enabled":true,"host":"smtp.heraklesbet.com","port":"587","username":"noreply@heraklesbet.com","password":"","from":"Heraklesbet <noreply@heraklesbet.com>"}'::jsonb),
  ('sms',         '{"enabled":true,"apiUrl":"https://api.sempico.com/sms/send","apiKey":"","sender":"LACOSTEBET"}'::jsonb),
  ('verification','{"sms":[{"id":"sms-api","title":"SMS API (Sempico)","enabled":true,"channel":"telefon"},{"id":"sms-register","title":"Kayıt doğrulaması","enabled":true,"channel":"telefon"},{"id":"sms-withdraw","title":"Para çekme doğrulaması","enabled":true,"channel":"telefon"},{"id":"sms-forgot","title":"Şifremi unuttum kanalı","enabled":false,"channel":"e-posta"}],"mail":[{"id":"mail-smtp","title":"SMTP","enabled":true,"channel":"e-posta"},{"id":"mail-register","title":"Kayıt doğrulaması","enabled":true,"channel":"e-posta"},{"id":"mail-otp","title":"Giriş doğrulaması (OTP)","enabled":false,"channel":"e-posta"},{"id":"mail-password","title":"Şifre değiştirme doğrulaması","enabled":true,"channel":"e-posta"}]}'::jsonb),
  ('telegram',    '{"enabled":true,"token":"","brand":"Heraklesbet","approver":"adminriven","chatId":"-1001234567890","admins":[{"id":"1","name":"Riven Admin","chatId":"-1001234567890"},{"id":"2","name":"Finans Ekibi","chatId":"-1009876543210"},{"id":"3","name":"Risk Uyarıları","chatId":"-1001122334455"}]}'::jsonb),
  ('mobile_app',  '{"ios":{"published":true,"url":"https://apps.apple.com/app/heraklesbet/id6449812345","minVersion":"3.2.0"},"android":{"published":true,"url":"https://cdn.heraklesbet.com/app/heraklesbet-latest.apk","minVersion":"3.1.5"}}'::jsonb),
  ('site_home',   '{"loginModal":true,"maintenance":false}'::jsonb)
on conflict (key) do nothing;

-- ── 2) yetki şablonları ───────────────────────────────────────
create table if not exists permission_templates (
  id          uuid primary key default gen_random_uuid(),
  name        text not null unique,
  permissions text[] not null default '{}',
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

alter table permission_templates enable row level security;
drop policy if exists "service_all_pt" on permission_templates;
create policy "service_all_pt" on permission_templates
  for all using (true) with check (true);

-- Varsayılan şablonlar (ad zaten varsa atlanır)
insert into permission_templates (name, permissions) values
  ('Finans',        array['Üye görüntüle','Üye düzenle','Üye banla','Yatırım onayla','Çekim onayla','Bakiye düzelt','Bonus tanımla','Bonus iptal et','KYC onayla','KYC reddet','Destek yanıtla','Risk uyarısı kapat','Çoklu hesap karar ver']),
  ('Canlı Destek',  array['Üye görüntüle','Destek yanıtla','KYC onayla','KYC reddet','Aktivite logları gör']),
  ('Operasyon',     array['Çekim onayla','Bakiye düzelt','Bonus tanımla','Bonus iptal et','KYC onayla','KYC reddet','Destek yanıtla','Risk uyarısı kapat','Çoklu hesap karar ver','Rapor indir','Oyun yönet','Sağlayıcı yönet','Kategori yönet','Site içeriği düzenle','Operatör yönet']),
  ('Full Yetki',    array['Üye görüntüle','Üye düzenle','Üye banla','Yatırım onayla','Çekim onayla','Bakiye düzelt','Bonus tanımla','Bonus iptal et','KYC onayla','KYC reddet','Destek yanıtla','Risk uyarısı kapat','Çoklu hesap karar ver','Rapor indir','Oyun yönet','Sağlayıcı yönet','Kategori yönet','Site içeriği düzenle','Operatör yönet','Yetki şablonu düzenle','Aktivite logları gör']),
  ('Süper Admin',   array['Üye görüntüle','Üye düzenle','Üye banla','Yatırım onayla','Çekim onayla','Bakiye düzelt','Bonus tanımla','Bonus iptal et','KYC onayla','KYC reddet','Destek yanıtla','Risk uyarısı kapat','Çoklu hesap karar ver','Rapor indir','Oyun yönet','Sağlayıcı yönet','Kategori yönet','Site içeriği düzenle','Operatör yönet','Yetki şablonu düzenle','Aktivite logları gör','Ayarları düzenle','Telegram bot yönet','SMTP ayarları','SMS ayarları','Doğrulama ayarları'])
on conflict (name) do nothing;

-- ── 3) destek talepleri ───────────────────────────────────────
create table if not exists support_tickets (
  id          uuid primary key default gen_random_uuid(),
  ticket_no   bigint generated always as identity,
  member_id   uuid references members(id) on delete set null,
  subject     text not null,
  category    text not null default 'Diğer',
  status      text not null default 'open',       -- open | waiting | closed
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create table if not exists support_messages (
  id          uuid primary key default gen_random_uuid(),
  ticket_id   uuid not null references support_tickets(id) on delete cascade,
  sender      text not null default 'member',      -- member | operator
  sender_name text,
  body        text not null,
  read_at     timestamptz,
  created_at  timestamptz not null default now()
);

alter table support_tickets enable row level security;
alter table support_messages enable row level security;
drop policy if exists "service_all_st" on support_tickets;
drop policy if exists "service_all_sm" on support_messages;
create policy "service_all_st" on support_tickets for all using (true) with check (true);
create policy "service_all_sm" on support_messages for all using (true) with check (true);

create index if not exists support_tickets_status_idx  on support_tickets(status, created_at desc);
create index if not exists support_tickets_member_idx  on support_tickets(member_id);
create index if not exists support_messages_ticket_idx on support_messages(ticket_id, created_at);

-- ── 4) oyuncu cüzdan adresi (/wallets) ────────────────────────
alter table members add column if not exists tron_wallet       text;
alter table members add column if not exists wallet_network    text default 'TRON (TRC20)';
alter table members add column if not exists wallet_checked_at timestamptz;
create index if not exists members_tron_wallet_idx on members(tron_wallet) where tron_wallet is not null;

-- ── 5) kazı kazan: bilet fiyatı + günlük limit ───────────────
alter table scratch_config add column if not exists ticket_price numeric(18,2) not null default 100;
alter table scratch_config add column if not exists daily_limit  int not null default 10;

-- ── 6) risk türetmeleri için indeksler ────────────────────────
create index if not exists member_devices_fp_idx   on member_devices(fingerprint) where fingerprint is not null;
create index if not exists member_devices_ip_idx   on member_devices(ip) where ip is not null;
create index if not exists member_logins_fail_idx  on member_logins(created_at desc) where success = false;
create index if not exists member_logins_member_idx on member_logins(member_id, created_at desc);
