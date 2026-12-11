import { Suspense } from "react";
import type { Metadata } from "next";
import { getCrm, type CrmQuery } from "@/lib/data/crm";
import { ListSkeleton } from "@/components/ui/list-skeleton";
import { CrmView } from "./view";

export const metadata: Metadata = { title: "CRM" };

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default function CrmPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <div className="mx-auto max-w-[1440px]">
      <Suspense fallback={<ListSkeleton />}>
        <CrmSection searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function CrmSection({ searchParams }: { searchParams: SearchParams }) {
  const sp = await searchParams;
  const str = (k: string) => (typeof sp[k] === "string" ? (sp[k] as string) : undefined);

  const query: CrmQuery = {
    segment: str("segment") ?? "all",
    from: str("from"),
    to: str("to"),
    search: str("q"),
    page: Number(str("page") ?? 1) || 1,
    pageSize: Number(str("size") ?? 20) || 20,
  };

  const result = await getCrm(query);

  return <CrmView query={query} result={result} />;
}
