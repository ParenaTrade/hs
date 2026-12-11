import { Suspense } from "react";
import type { Metadata } from "next";
import { getSupport, type SupportQuery } from "@/lib/data/support";
import { ListSkeleton } from "@/components/ui/list-skeleton";
import { SupportView } from "./view";

export const metadata: Metadata = { title: "Destek Talepleri" };

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default function SupportPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <div className="mx-auto max-w-[1440px]">
      <Suspense fallback={<ListSkeleton />}>
        <SupportSection searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function SupportSection({ searchParams }: { searchParams: SearchParams }) {
  const sp = await searchParams;
  const str = (k: string) => (typeof sp[k] === "string" ? (sp[k] as string) : undefined);

  const query: SupportQuery = {
    status: str("status") ?? "all",
    category: str("category") ?? "all",
    from: str("from"),
    to: str("to"),
    search: str("q"),
    page: Number(str("page") ?? 1) || 1,
    pageSize: Number(str("size") ?? 20) || 20,
  };

  const result = await getSupport(query);

  return <SupportView query={query} result={result} />;
}
