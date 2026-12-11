import { Suspense } from "react";
import type { Metadata } from "next";
import { getMemberDetail } from "@/lib/data/member-detail";
import { ListSkeleton } from "@/components/ui/list-skeleton";
import { MemberDetailView } from "./view";

export const metadata: Metadata = { title: "Üye Detayı" };

type Params = Promise<{ id: string }>;
type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default function MemberDetailPage({
  params,
  searchParams,
}: {
  params: Params;
  searchParams: SearchParams;
}) {
  return (
    <div className="mx-auto max-w-[1440px]">
      {/* Veri erişimi Suspense içinde: statik kabuk anında boyanır, detay stream edilir. */}
      <Suspense fallback={<ListSkeleton />}>
        <MemberDetailSection params={params} searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function MemberDetailSection({
  params,
  searchParams,
}: {
  params: Params;
  searchParams: SearchParams;
}) {
  const { id } = await params;
  const sp = await searchParams;
  const tab = typeof sp.tab === "string" ? sp.tab : "summary";

  const data = await getMemberDetail(id);

  return <MemberDetailView data={data} initialTab={tab} />;
}
