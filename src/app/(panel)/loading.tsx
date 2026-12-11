import { ListSkeleton } from "@/components/ui/list-skeleton";

/**
 * Panel yükleme iskeleti.
 * Next.js bu dosyayı (panel) layout children'ını <Suspense> içine alır;
 * istek-bağımlı içerik statik kabuğun ardında stream edilir (Cache Components).
 */
export default function PanelLoading() {
  return (
    <div className="mx-auto max-w-[1440px]">
      <ListSkeleton />
    </div>
  );
}
