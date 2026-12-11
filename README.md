# Lacostebet Backoffice

`backoffice.lacostebet.com` panelinin **Next.js (App Router) + Supabase + Vercel** üzerindeki yeniden inşası.

## Altyapı

| Katman | Teknoloji |
|---|---|
| Frontend | Next.js 16 (App Router) · React 19 · Tailwind CSS v4 · lucide-react |
| Veritabanı | Supabase (PostgreSQL) — `supabase/migrations/*.sql` |
| Gerçek zamanlı | Socket.io / Supabase Realtime (planlanan) |
| Auth | HTTP-only session cookie (HMAC imzalı) + opsyonel TOTP 2FA |
| Deploy | Vercel |

## Kurulum

```bash
# 1) Bağımlılıklar
npm install

# 2) Ortam değişkenleri
cp .env.example .env.local
# .env.local dosyasını doldurun:
#   NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY, SUPABASE_SERVICE_ROLE_KEY, AUTH_SECRET

# 3) Veritabanı şeması
# Supabase Dashboard > SQL Editor > New query > supabase/migrations/0001_init.sql içeriğini yapıştırın > Run
# veya Supabase CLI ile: supabase db push

# 4) Geliştirme
npm run dev
```

### Demo girişi (Supabase yapılandırılmamışken)

| Alan | Değer |
|---|---|
| Kullanıcı adı | `akin` |
| Şifre | `demo1234` |

Supabase ve `SUPABASE_SERVICE_ROLE_KEY` tanımlandığında gerçek `operators` tablosu üzerinden
doğrulama yapılır (şifre `scrypt$salt$hash` biçiminde saklanır).

## Yapı

```
src/
  app/
    layout.tsx              # kök layout (Inter, tr, tema provider)
    login/page.tsx          # giriş ekranı (2 kolon)
    (panel)/layout.tsx      # sidebar + topbar iskeleti
    (panel)/page.tsx        # panel (dashboard)
    api/auth/login|rlogout  # oturum API'leri
  components/
    theme-provider.tsx      # açık/koyu/sistem teması
    sidebar.tsx             # koyu menü + bölüm rozetleri
    topbar.tsx              # breadcrumb, ⌘K, çevrimiçi, tema, bildirim
    dashboard.tsx           # panel görünümü
    ui/                     # Badge, Card, Stat
  lib/
    menu.ts                 # menü hiyerarşisi + sayfa başlıkları
    types.ts                # DB tablo tipleri (0001_init.sql ile eşleşir)
    auth.ts                 # session cookie + scrypt doğrulama
    format.ts               # tr-TR para/tarih biçimleri
    supabase.ts             # ortak + service-role istemciler
    data/dashboard.ts       # veri katmanı (Supabase yoksa demo veri)
supabase/migrations/
  0001_init.sql             # tüm tablolar + RLS + seed
```

## Tasarım sistemi

Token'lar `src/app/globals.css` içinde: canvas `#f5f7f9`, primary `#007f4a`,
koyu sidebar `#081711`, soft durum renkleri (success/warning/danger/info),
6 grafik rengi, katmanlı gölgeler. Tema `.dark` sınıfı üzerinden değişir.

## Yol haritası

- [x] İskelet + tasarım sistemi + login + panel
- [ ] Liste sayfaları (yatırım, çekim, üyeler, KYC…) — ortak filtre+tablo bileşenleri
- [ ] Üye detay sayfası (13 sekme)
- [ ] Yönetim formları (ödeme yöntemleri, kazı kazan, VIP)
- [ ] Gerçek zamanlı sayaçlar (WebSocket)
- [ ] Aktivite logları + 2FA akışı
