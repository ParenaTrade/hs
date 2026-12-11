# Liste Sayfası Şablonu (backoffice)

Bu dosya, backoffice'deki kalan liste sayfalarını üretmek için KALIP'tır.
Aşağıdaki 3 katman her sayfada zorunludur. Mevcut örnekler:
`deposits`, `withdrawals`, `users`, `kyc`.

## 1. Veri katmanı — `src/lib/data/<segit>.ts`

```ts
import { createServiceClient } from "@/lib/supabase";

export interface XQuery { /* filtreler (string ağırlıklı) */ page?: number; pageSize?: number; }
export interface XResult { rows: Row[]; total: number; isDemo: boolean; }

// DEMO veriyi MODÜL BAŞINDA üret. İçinde Date.now()/new Date() VARSA
// yine modül başında çalıştır — render sırasında çağırmak prerender hatası verir.
const DEMO: Row[] = makeDemo();

export async function getX(q: XQuery): Promise<XResult> {
  const db = createServiceClient();
  if (db) {
    try {
      // filtreleri zincirle, .range() ile sayfala, error varsa demo'ya düş
      const { data, count, error } = await query.order(...).range(...);
      if (error) throw error;
      return { rows: (data ?? []) as Row[], total: count ?? 0, isDemo: false };
    } catch { /* demo'ya düş */ }
  }
  // demo: filtrele + sayfala, isDemo: true
}
```

Kurallar:
- `Date.now()` / `new Date()` SADECE modül başında (DEMO üretimi içinde). Fonksiyon gövdesinde YOK.
- Supabase sorgusu `try/catch` içinde, hata → demo'ya düş.
- Supabase env yoksa zaten demo'ya düşer (`createServiceClient()` null döner).

## 2. Görünüm — `src/app/(panel)/<route>/view.tsx`

```tsx
"use client";
// lucide ikonları BURADA import et. Sunucu asla bileşen prop'u geçirmez
// (RSC → client sınırında fonksiyon/forwardRef geçirilemez — build hatası verir).
import { PageHeader } from "@/components/ui/page-header";
import { FilterBar, FilterField, SearchInput, DateInput, NumberInput, SelectInput } from "@/components/ui/filter-bar";
import { Segment } from "@/components/ui/segment";            // durum/route segmentleri için
import { DataTable, type Column } from "@/components/ui/data-table";
import { StatusBadge, Badge } from "@/components/ui/badge";
import { useFilters } from "@/hooks/use-filters";
import { formatDateTime, formatTRY, formatNumber, formatDate } from "@/lib/format";

const DEFAULTS: Record<string, string> = { /* varsayılan filtreler */ page: "1", size: "20" };

export function XView({ query, result }: { query: XQuery; result: XResult }) {
  const { values, set, apply, reset, patch } = useFilters(DEFAULTS);
  const columns: Column<Row>[] = [ /* ... */ ];
  return (
    <div className="space-y-4">
      <PageHeader icon={X} title="..." count={result.total} countLabel="kayıt" description="..." />
      {/* varsa özet kartları: grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6 */}
      <form onSubmit={(e) => { e.preventDefault(); apply(); }}>
        <FilterBar onReset={reset}>
          <FilterField label="..." className="w-full sm:w-40">
            <SelectInput value={values.x} onChange={(v) => set("x", v)} options={[...]} />
          </FilterField>
          {/* ... */}
        </FilterBar>
      </form>
      <DataTable
        columns={columns} rows={result.rows} rowKey={(r) => r.id}
        emptyTitle="..." emptyHint="..."
        pagination={{
          page: query.page ?? 1, pageSize: query.pageSize ?? 20, total: result.total,
          onPageChange: (p) => patch({ page: String(p) }),
          onPageSizeChange: (n) => patch({ size: String(n), page: "1" }),
        }}
      />
    </div>
  );
}
```

- Sekmeler için `Segment` bileşeni (`src/components/ui/segment.tsx`) — ama sekme URL'e
  yazılıyorsa `useFilters` DEFAULTS'e ekle ve `set`+`apply` ile yönet.
- Özet kartı deseni: `Summary` helper (users/view.tsx'e bak).
- Türkçe etiket, tr-TR format (`formatTRY`, `formatDateTime` vb. `src/lib/format.ts`).

## 3. Sayfa — `src/app/(panel)/<route>/page.tsx`

```tsx
import { Suspense } from "react";
import type { Metadata } from "next";
import { getX, type XQuery } from "@/lib/data/x";
import { ListSkeleton } from "@/components/ui/list-skeleton";
import { XView } from "./view";

export const metadata: Metadata = { title: "..." };

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default function XPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <div className="mx-auto max-w-[1440px]">
      <Suspense fallback={<ListSkeleton />}>
        <XSection searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function XSection({ searchParams }: { searchParams: SearchParams }) {
  const sp = await searchParams;
  const str = (k: string) => (typeof sp[k] === "string" ? (sp[k] as string) : undefined);
  const query: XQuery = { /* str("...") */ page: Number(str("page") ?? 1) || 1, pageSize: Number(str("size") ?? 20) || 20 };
  const result = await getX(query);
  return <XView query={query} result={result} />;
}
```

## Kesin kurallar (hepsi build/dev hatası üretti, tekrarlama)

1. **`searchParams`'ı sayfa gövdesinde `await` ETME** — hep `<Suspense>` içindeki
   async child'da. Yoksa prerender hatası: "URL data outside Suspense".
2. **Sunucu → client'a ikon/fonksiyon geçirme** — `icon={X}` prop'u YOK;
   ikonu view (client) dosyasında import et. Hata: "Only plain objects can be passed".
3. **`Date.now()`/`new Date()` render sırasında çağırma** — modül başında sabitle.
   Hata: "unstable value `Date.now()` while prerendering".
4. View `"use client"`; page server. Page'de `metadata` export'u var.
5. Filtreler URL'de (`useFilters`), sunucu da aynı URL'i okur — iki taraf aynı DEFAULTS.
6. Menü rotası `src/lib/menu.ts`'te zaten tanımlı — `PAGE_TITLES`'a yeni ekleme gerekmez.
7. Build: `npm.cmd run build` (PowerShell'de `npm.ps1` engelli). Hata varsa düzelt.
