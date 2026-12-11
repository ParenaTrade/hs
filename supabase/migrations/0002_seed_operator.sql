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
