-- ============================================================
-- 0006_member_actions.sql
-- Üye işlem yazma yolları (batch 3):
--   * member_notifications    → üyeye mail/bildirim gönderim kaydı
--   * risk_group_decisions    → çoklu hesap grup kararları (kalıcı)
--   * members.session_revoked_at → "tüm oturumları kapat" için token iptali
-- Yeniden çalıştırılabilir: IF NOT EXISTS / DO blokları.
-- ============================================================

-- 1) Üye bildirimleri (kanal: mail | push; durum: queued | sent | failed)
create table if not exists member_notifications (
  id         uuid primary key default gen_random_uuid(),
  member_id  uuid not null references members(id) on delete cascade,
  channel    text not null default 'push',      -- mail | push
  subject    text,
  body       text not null,
  status     text not null default 'queued',    -- queued | sent | failed
  error      text,
  created_at timestamptz not null default now()
);
alter table member_notifications enable row level security;
drop policy if exists "service_all_mn" on member_notifications;
create policy "service_all_mn" on member_notifications
  for all using (true) with check (true);
create index if not exists member_notifications_member_idx
  on member_notifications(member_id, created_at desc);

-- 2) Çoklu hesap grup kararları (grup id: 'ip-<deger>' | 'fp-<deger>')
create table if not exists risk_group_decisions (
  group_id    text primary key,
  decision    text not null,                    -- confirmed | rejected
  decided_by  text,
  decided_at  timestamptz not null default now()
);
alter table risk_group_decisions enable row level security;
drop policy if exists "service_all_rgd" on risk_group_decisions;
create policy "service_all_rgd" on risk_group_decisions
  for all using (true) with check (true);

-- 3) Üye oturum iptali: token bu zamandan önce üretilmişse geçersiz sayılır.
alter table members add column if not exists session_revoked_at timestamptz;

-- 4) Üye 2FA durumu (panel "2FA Sıfırla" butonu bunu sıfırlar)
alter table members add column if not exists two_fa_enabled boolean not null default false;
