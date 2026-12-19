-- 0010_kyc_storage.sql
-- KYC kimlik belgesi görselleri için Supabase Storage kovası.
-- Bucket'lar SQL Editor'de doğrudan oluşturulamadığı için idempotent tanım:
-- bucket zaten varsa yalnızca gizlilik (public=false) dayatılır.
--
-- Erişim modeli: bucket ÖZEL (private).
-- Görseller yalnızca oturum korumalı uç noktalar üzerinden görüntülenir:
--   GET /api/admin/kyc/image?path=...   (admin/support oturumu)
--   GET /api/member/kyc/image?path=...  (üye oturumu, yalnızca kendi klasörü)
-- service_role ile yüklenir/okunur; anon anahtarla erişim kapalıdır.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'kyc_images',
  'kyc_images',
  false,
  5242880, -- 5 MB
  array['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif']
)
on conflict (id) do update set public = false;
