import { Suspense } from "react";
import type { Metadata } from "next";
import { getRisk, type RiskQuery } from "@/lib/data/risk";
import { ListSkeleton } from "@/components/ui/list-skeleton";
import { RiskView } from "./view";

export const metadata: Metadata = { title: "Risk & Dolandırıcılık" };

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default function RiskPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <div className="mx-auto max-w-[1440px]">
      <Suspense fallback={<ListSkeleton />}>
        <RiskSection searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function RiskSection({ searchParams }: { searchParams: SearchParams }) {
  const sp = await searchParams;
  const str = (k: string) => (typeof sp[k] === "string" ? (sp[k] as string) : undefined);

  const query: RiskQuery = {
    severity: str("severity") ?? "all",
    status: str("status") ?? "all",
    from: str("from"),
    to: str("to"),
    search: str("q"),
    page: Number(str("page") ?? 1) || 1,
    pageSize: Number(str("size") ?? 20) || 20,
  };

  const result = await getRisk(query);

  return <RiskView query={query} result={result} />;
}
