-- ============================================================
-- 0009_admin_module_writes.sql
--
-- Denetim bulgusu: admin panelindeki 8 modülün (Operatörler,
-- VIP Seviyeleri, Bonus Kodları, Bonuslar, Casino Oyunları,
-- Oyun Sağlayıcıları, Oyun Kategorileri, Risk Uyarıları)
-- ekle / düzenle / sil işlemleri yalnızca tarayıcı belleğinde
-- çalışıyordu; DB'ye hiç yazılmıyordu.
--
-- Bu migration:
--   1) Eksik kolonları ekler (oyun, promosyon, bonus kodu,
--      VIP, sağlayıcı),
--   2) "Oyun Kategorileri" için gerçek tabloyu oluşturur,
--   3) Risk kararı tablosunu oluşturur (çoklu hesap kararlarından
--      ayrı tutulur, mevcut veriye dokunulmaz).
--
-- Yeniden çalıştırılabilir: if not exists + on conflict do nothing.
-- Mevcut satırlar değiştirilmez / silinmez.
-- ============================================================

-- ── Casino oyunları ──────────────────────────────────────────
alter table games
  add column if not exists rtp        numeric(5,2) not null default 96;
alter table games
  add column if not exists featured   boolean not null default false;
alter table games
  add column if not exists maintenance boolean not null default false;
alter table games
  add column if not exists updated_at timestamptz not null default now();

drop trigger if exists games_updated_at on games;
create trigger games_updated_at before update on games
  for each row execute function set_updated_at();

-- ── Promosyonlar (yayın takvimi) ─────────────────────────────
alter table promotions
  add column if not exists starts_at timestamptz;
alter table promotions
  add column if not exists ends_at   timestamptz;

-- ── Bonus kodları ────────────────────────────────────────────
alter table bonus_codes
  add column if not exists claim_type  text not null default 'many';  -- single | many | unlimited
alter table bonus_codes
  add column if not exists max_claims  integer;
alter table bonus_codes
  add column if not exists starts_at   timestamptz;
alter table bonus_codes
  add column if not exists ends_at     timestamptz;
alter table bonus_codes
  add column if not exists created_by  text;

-- ── VIP seviyeleri ───────────────────────────────────────────
alter table vip_levels
  add column if not exists cashback_pct     numeric(5,2)  not null default 0;
alter table vip_levels
  add column if not exists monthly_bonus    numeric(18,2) not null default 0;
alter table vip_levels
  add column if not exists withdrawal_limit numeric(18,2) not null default 0;
alter table vip_levels
  add column if not exists support_level    text not null default 'Standart';
alter table vip_levels
  add column if not exists perks            text[] not null default '{}';

-- ── Oyun sağlayıcıları ───────────────────────────────────────
alter table game_providers
  add column if not exists api_url        text;
alter table game_providers
  add column if not exists revenue_share  numeric(5,2) not null default 0;
alter table game_providers
  add column if not exists contract_pending boolean not null default false;

-- ── Risk uyarıları kararları ─────────────────────────────────
-- risk_group_decisions (çoklu hesap grupları) ile karışmaması
-- için ayrı tablo: alert_id = risk.ts'in ürettiği uyarı kimliği
-- (fp-…, ip-…, login-…, wd-…, kyc-…).
create table if not exists risk_alert_decisions (
  alert_id   text primary key,
  decision   text not null,               -- reviewing | closed
  decided_by text,
  decided_at timestamptz not null default now()
);
alter table risk_alert_decisions enable row level security;
-- policy yok → yalnızca service_role okur/yazar (0007 ile aynı kural)

-- ── Oyun kategorileri ────────────────────────────────────────
create table if not exists game_categories (
  id         uuid primary key default gen_random_uuid(),
  name       text not null unique,
  slug       text not null unique,
  kind       text not null default 'Casino',   -- Casino | Spor | Diğer
  icon       text not null default '🎲',
  sort_order int  not null default 0,
  visible    boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
drop trigger if exists game_categories_updated_at on game_categories;
create trigger game_categories_updated_at before update on game_categories
  for each row execute function set_updated_at();
alter table game_categories enable row level security;
-- policy yok → yalnızca service_role

-- Sitenin temel kategori seti (çakışma varsa atlanır)
insert into game_categories (name, slug, kind, icon, sort_order) values
  ('Slot',          'slot',           'Casino', '🎰', 10),
  ('Canlı Casino',  'canli-casino',   'Casino', '🎲', 20),
  ('Masa Oyunları', 'masa-oyunlari',  'Casino', '♠',  30),
  ('Jackpot',       'jackpot',        'Casino', '💰', 40),
  ('Crash',         'crash',          'Casino', '🚀', 50),
  ('Kazı Kazan',    'kazi-kazan',     'Casino', '🎟', 60),
  ('Poker',         'poker',          'Casino', '♦',  70),
  ('Bingo',         'bingo',          'Diğer',  '🎱', 80),
  ('Drop & Win',    'drop-win',       'Casino', '🎁', 90),
  ('Spor Bahisleri','spor',           'Spor',   '⚽', 100),
  ('Canlı Bahis',   'canli-bahis',    'Spor',   '📺', 110),
  ('E-Spor',        'espor',          'Spor',   '🎮', 120),
  ('Sanal Bahis',   'sanal',          'Spor',   '🏇', 130)
on conflict (slug) do nothing;

-- Oyunlarda kullanılan ama sette olmayan kategorileri taşı
insert into game_categories (name, slug, kind, icon, sort_order)
select distinct on (lower(trim(g.category)))
  nullif(trim(g.category), ''),
  lower(regexp_replace(nullif(trim(g.category), ''), '[^a-zA-Z0-9]+', '-', 'g')),
  'Casino',
  '🎲',
  900
from games g
where nullif(trim(g.category), '') is not null
on conflict (slug) do nothing;
