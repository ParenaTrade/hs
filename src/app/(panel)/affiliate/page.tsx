import { Suspense } from "react";
import type { Metadata } from "next";
import { getAffiliates, type AffiliateQuery } from "@/lib/data/affiliate";
import { ListSkeleton } from "@/components/ui/list-skeleton";
import { AffiliatesView } from "./view";

export const metadata: Metadata = { title: "Ortaklar" };

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default function AffiliatePage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <div className="mx-auto max-w-[1440px]">
      <Suspense fallback={<ListSkeleton />}>
        <AffiliateSection searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function AffiliateSection({ searchParams }: { searchParams: SearchParams }) {
  const sp = await searchParams;
  const str = (k: string) => (typeof sp[k] === "string" ? (sp[k] as string) : undefined);

  const query: AffiliateQuery = {
    status: str("status") ?? "all",
    level: str("level") ?? "all",
    from: str("from"),
    to: str("to"),
    search: str("q"),
    page: Number(str("page") ?? 1) || 1,
    pageSize: Number(str("size") ?? 20) || 20,
  };

  const result = await getAffiliates(query);

  return <AffiliatesView query={query} result={result} />;
}
