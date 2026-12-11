import { Suspense } from "react";
import type { Metadata } from "next";
import { getSportBets, type SportBetQuery } from "@/lib/data/sports";
import { ListSkeleton } from "@/components/ui/list-skeleton";
import { SportsBetsView } from "./view";

export const metadata: Metadata = { title: "Spor Bahisleri" };

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default function SportsBetsPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <div className="mx-auto max-w-[1440px]">
      <Suspense fallback={<ListSkeleton />}>
        <SportsSection searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function SportsSection({ searchParams }: { searchParams: SearchParams }) {
  const sp = await searchParams;
  const str = (k: string) => (typeof sp[k] === "string" ? (sp[k] as string) : undefined);

  const query: SportBetQuery = {
    status: str("status") ?? "all",
    league: str("league") ?? "all",
    from: str("from"),
    to: str("to"),
    search: str("q"),
    page: Number(str("page") ?? 1) || 1,
    pageSize: Number(str("size") ?? 20) || 20,
  };

  const result = await getSportBets(query);

  return <SportsBetsView query={query} result={result} />;
}
