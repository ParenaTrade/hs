/**
 * Liste sayfası yükleme iskeleti.
 * Sayfa-içi <Suspense> fallback'i ve (panel)/loading.tsx tarafından paylaşılır;
 * düzen gerçek liste sayfasıyla birebir aynıdır (başlık + özet + filtre + tablo).
 */
export function ListSkeleton() {
  return (
    <div className="space-y-4 animate-pulse" aria-busy="true" aria-label="Yükleniyor">
      {/* Sayfa başlığı: kare ikon + başlık + rozet + açıklama */}
      <div className="flex items-start gap-3.5">
        <div className="size-11 shrink-0 rounded-xl border border-line bg-surface shadow-card" />
        <div className="min-w-0 pt-0.5">
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="h-6 w-44 rounded-md bg-fill-2" />
            <div className="h-5 w-24 rounded-full bg-fill-2" />
          </div>
          <div className="mt-2 h-4 w-72 max-w-full rounded bg-fill-2" />
        </div>
      </div>

      {/* Özet kartları satırı */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {Array.from({ length: 6 }, (_, i) => (
          <div key={i} className="rounded-xl border border-line bg-surface p-3.5 shadow-card">
            <div className="h-3.5 w-16 rounded bg-fill-2" />
            <div className="mt-2 h-5 w-24 rounded bg-fill-2" />
          </div>
        ))}
      </div>

      {/* Filtre kartı */}
      <div className="rounded-xl border border-line bg-surface p-4 shadow-card">
        <div className="flex flex-wrap items-end gap-x-5 gap-y-3.5">
          {["w-56", "w-36", "w-40", "w-40", "w-28"].map((w, i) => (
            <div key={i} className={i === 0 ? "w-full sm:w-56" : "w-full sm:w-36"}>
              <div className="mb-1.5 h-3.5 w-14 rounded bg-fill-2" />
              <div className={`h-10 rounded-lg border border-line bg-fill-1 ${i === 0 ? "w-full sm:w-56" : w}`} />
            </div>
          ))}
          <div className="ml-auto flex items-center gap-2">
            <div className="h-10 w-20 rounded-lg border border-line bg-fill-1" />
            <div className="h-10 w-28 rounded-lg bg-fill-2" />
          </div>
        </div>
      </div>

      {/* Tablo kartı */}
      <div className="overflow-hidden rounded-xl border border-line bg-surface shadow-card">
        <div className="flex gap-4 border-b border-line px-4 py-3">
          {["w-20", "w-24", "w-16", "w-20", "w-16", "w-20", "w-28"].map((w, i) => (
            <div key={i} className={`h-3.5 rounded bg-fill-2 ${w}`} />
          ))}
        </div>
        {Array.from({ length: 8 }, (_, r) => (
          <div key={r} className="flex items-center gap-4 border-b border-line px-4 py-3.5 last:border-b-0">
            {["w-24", "w-28", "w-16", "w-20", "w-16", "w-20", "w-24"].map((w, i) => (
              <div key={i} className={`h-4 rounded bg-fill-1 ${w}`} />
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}
