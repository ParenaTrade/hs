import { Suspense } from "react";
import type { Metadata } from "next";
import { getLivePlayers, type LiveQuery } from "@/lib/data/live-players";
import { ListSkeleton } from "@/components/ui/list-skeleton";
import { LivePlayersView } from "./view";

export const metadata: Metadata = { title: "Oyundakiler" };

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default function LivePlayersPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <div className="mx-auto max-w-[1440px]">
      <Suspense fallback={<ListSkeleton />}>
        <LiveSection searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function LiveSection({ searchParams }: { searchParams: SearchParams }) {
  const sp = await searchParams;
  const str = (k: string) => (typeof sp[k] === "string" ? (sp[k] as string) : undefined);

  const query: LiveQuery = {
    range: str("range") ?? "1h",
    search: str("q"),
    page: Number(str("page") ?? 1) || 1,
    pageSize: Number(str("size") ?? 20) || 20,
  };

  const result = await getLivePlayers(query);

  return <LivePlayersView query={query} result={result} />;
}
