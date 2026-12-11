import { Suspense } from "react";
import type { Metadata } from "next";
import { getCasinoGames, type CasinoGameQuery } from "@/lib/data/casino-games";
import { ListSkeleton } from "@/components/ui/list-skeleton";
import { CasinoGamesView } from "./view";

export const metadata: Metadata = { title: "Casino Oyunları" };

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default function CasinoGamesPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <div className="mx-auto max-w-[1440px]">
      <Suspense fallback={<ListSkeleton />}>
        <CasinoSection searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function CasinoSection({ searchParams }: { searchParams: SearchParams }) {
  const sp = await searchParams;
  const str = (k: string) => (typeof sp[k] === "string" ? (sp[k] as string) : undefined);

  const query: CasinoGameQuery = {
    status: str("status") ?? "all",
    provider: str("provider") ?? "all",
    category: str("category") ?? "all",
    from: str("from"),
    to: str("to"),
    search: str("q"),
    page: Number(str("page") ?? 1) || 1,
    pageSize: Number(str("size") ?? 20) || 20,
  };

  const result = await getCasinoGames(query);

  return <CasinoGamesView query={query} result={result} />;
}
