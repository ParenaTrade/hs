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
