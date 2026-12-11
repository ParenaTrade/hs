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
