import { Suspense } from "react";
import type { Metadata } from "next";
import { getBonuses, type BonusQuery } from "@/lib/data/bonuses";
import { ListSkeleton } from "@/components/ui/list-skeleton";
import { BonusesView } from "./view";

export const metadata: Metadata = { title: "Bonuslar" };

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default function BonusesPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <div className="mx-auto max-w-[1440px]">
      <Suspense fallback={<ListSkeleton />}>
        <BonusesSection searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function BonusesSection({ searchParams }: { searchParams: SearchParams }) {
  const sp = await searchParams;
  const str = (k: string) => (typeof sp[k] === "string" ? (sp[k] as string) : undefined);

  const query: BonusQuery = {
    status: str("status") ?? "all",
    type: str("type") ?? "all",
    from: str("from"),
    to: str("to"),
    search: str("q"),
    page: Number(str("page") ?? 1) || 1,
    pageSize: Number(str("size") ?? 20) || 20,
  };

  const result = await getBonuses(query);

  return <BonusesView query={query} result={result} />;
}
