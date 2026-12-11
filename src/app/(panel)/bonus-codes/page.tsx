import { Suspense } from "react";
import type { Metadata } from "next";
import { getBonusCodes, type BonusCodeQuery } from "@/lib/data/bonus-codes";
import { ListSkeleton } from "@/components/ui/list-skeleton";
import { BonusCodesView } from "./view";

export const metadata: Metadata = { title: "Bonus Kodları" };

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default function BonusCodesPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <div className="mx-auto max-w-[1440px]">
      <Suspense fallback={<ListSkeleton />}>
        <BonusCodesSection searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function BonusCodesSection({ searchParams }: { searchParams: SearchParams }) {
  const sp = await searchParams;
  const str = (k: string) => (typeof sp[k] === "string" ? (sp[k] as string) : undefined);

  const query: BonusCodeQuery = {
    status: str("status") ?? "all",
    type: str("type") ?? "all",
    from: str("from"),
    to: str("to"),
    search: str("q"),
    page: Number(str("page") ?? 1) || 1,
    pageSize: Number(str("size") ?? 20) || 20,
  };

  const result = await getBonusCodes(query);

  return <BonusCodesView query={query} result={result} />;
}
