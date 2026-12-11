import { Suspense } from "react";
import type { Metadata } from "next";
import { getPragmatic, type PragmaticQuery } from "@/lib/data/pragmatic";
import { ListSkeleton } from "@/components/ui/list-skeleton";
import { PragmaticView } from "./view";

export const metadata: Metadata = { title: "Pragmatic Play" };

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default function PragmaticPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <div className="mx-auto max-w-[1440px]">
      <Suspense fallback={<ListSkeleton />}>
        <PragmaticSection searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function PragmaticSection({ searchParams }: { searchParams: SearchParams }) {
  const sp = await searchParams;
  const str = (k: string) => (typeof sp[k] === "string" ? (sp[k] as string) : undefined);

  const query: PragmaticQuery = {
    status: str("status") ?? "all",
    category: str("category") ?? "all",
    from: str("from"),
    to: str("to"),
    search: str("q"),
    page: Number(str("page") ?? 1) || 1,
    pageSize: Number(str("size") ?? 20) || 20,
  };

  const result = await getPragmatic(query);

  return <PragmaticView query={query} result={result} />;
}
