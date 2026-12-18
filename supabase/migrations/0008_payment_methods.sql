-- ============================================================
-- 0008_payment_methods.sql — Ödeme Yöntemleri modülünü gerçekten
-- tabloya bağlı kılar.
--
-- Bulgalar:
--   * payment_methods tablosu canlıda BOŞTU (sayfa demo/boş görünüyordu)
--   * arayüzdeki "Ücret oranı / Sabit ücret" alanları şemada yoktu
--     (veri katmanı 0 yazıyordu)
--   * kayıt/silme API rotası yoktu — sayfa yalnızca yerel state
--     üzerinde çalışıyordu (sahte kayıt)
--
-- Yeniden çalıştırılabilir: add column if not exists + on conflict.
-- ============================================================

alter table payment_methods
  add column if not exists fee_pct   numeric(6,3)  not null default 0,
  add column if not exists fee_fixed numeric(18,2) not null default 0;

-- Oyuncuya görünen ilk yöntem seti (slug çakışması varsa atlanır)
insert into payment_methods
  (label, slug, kind, direction, min_amount, max_amount, fee_pct, fee_fixed, sort_order, active)
values
  ('Banka Havalesi (FAST)', 'bank-havlesi-fast', 'bank',         'deposit', 50,  100000, 0,   0,  10, true),
  ('Papara',                'papara',            'manual',       'deposit', 50,  50000,  0,   0,  20, true),
  ('USDT (TRC20)',          'usdt-trc20',        'crypto',       'deposit', 200, 250000, 0,   0,  30, true),
  ('BTC (Bitcoin)',         'btc',               'crypto',       'deposit', 200, 250000, 0,   0,  40, true),
  ('ETH (Ethereum)',        'eth',               'crypto',       'deposit', 200, 250000, 0,   0,  50, true),
  ('Kredi Kartı',           'kredi-karti',       'auto_provider','deposit', 100, 50000,  1.5, 5,  60, true),
  ('PayFix',                'payfix',            'manual',       'deposit', 50,  50000,  0,   0,  70, true),
  ('Mefete',                'mefete',            'manual',       'deposit', 50,  50000,  0,   0,  80, true),
  ('Anında QR',             'aninda-qr',         'bank',         'deposit', 50,  100000, 1,   0,  90, true),
  ('Cep Bank',              'cep-bank',          'bank',         'deposit', 50,  50000,  1,   0, 100, false)
on conflict (slug) do nothing;
