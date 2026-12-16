-- ============================================================
-- 0007_rls_hardening.sql — service_all_* politikalarını
-- yalnızca service_role'e kısıtla (anon erişimini kapat).
--
-- Bulgu (anon anahtarla salt-okunur probe):
--   settings            → smtp/sms/telegram sırları okunuyordu
--   permission_templates, support_tickets, support_messages,
--   member_notifications, risk_group_decisions → anon OKUMA+YAZMA
--   (politika: for all using (true) with check (true))
--   Core tablolar (members, bets, operators, transactions,
--   verification_codes, bonus_grants, activity_logs,
--   operator_sessions) zaten 401 dönüyordu — dokunulmuyor.
--
-- Gerekçe: uygulama bu tablolara yalnızca service_role ile
-- erişir (src/lib/supabase.ts → createServiceClient); anon
-- istemci hiçbir sorguda kullanılmıyor. Politika adları
-- korunur, yalnızca role sınırı eklenir.
-- Yeniden çalıştırılabilir (drop policy if exists).
-- ============================================================

alter table settings enable row level security;
drop policy if exists "service_all_settings" on settings;
create policy "service_all_settings" on settings
  for all to service_role using (true) with check (true);

alter table permission_templates enable row level security;
drop policy if exists "service_all_pt" on permission_templates;
create policy "service_all_pt" on permission_templates
  for all to service_role using (true) with check (true);

alter table support_tickets enable row level security;
drop policy if exists "service_all_st" on support_tickets;
create policy "service_all_st" on support_tickets
  for all to service_role using (true) with check (true);

alter table support_messages enable row level security;
drop policy if exists "service_all_sm" on support_messages;
create policy "service_all_sm" on support_messages
  for all to service_role using (true) with check (true);

alter table member_notifications enable row level security;
drop policy if exists "service_all_mn" on member_notifications;
create policy "service_all_mn" on member_notifications
  for all to service_role using (true) with check (true);

alter table risk_group_decisions enable row level security;
drop policy if exists "service_all_rgd" on risk_group_decisions;
create policy "service_all_rgd" on risk_group_decisions
  for all to service_role using (true) with check (true);
