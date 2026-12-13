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
