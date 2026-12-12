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
