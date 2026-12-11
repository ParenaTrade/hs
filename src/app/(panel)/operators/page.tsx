import { Suspense } from "react";
import type { Metadata } from "next";
import { getOperators, type OperatorQuery } from "@/lib/data/operators";
import { ListSkeleton } from "@/components/ui/list-skeleton";
import { OperatorsView } from "./view";

export const metadata: Metadata = { title: "Operatörler" };

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default function OperatorsPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <div className="mx-auto max-w-[1440px]">
      <Suspense fallback={<ListSkeleton />}>
        <OperatorsSection searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function OperatorsSection({ searchParams }: { searchParams: SearchParams }) {
  const sp = await searchParams;
  const str = (k: string) => (typeof sp[k] === "string" ? (sp[k] as string) : undefined);

  const query: OperatorQuery = {
    status: str("status") ?? "all",
    role: str("role") ?? "all",
    from: str("from"),
    to: str("to"),
    search: str("q"),
    page: Number(str("page") ?? 1) || 1,
    pageSize: Number(str("size") ?? 20) || 20,
  };

  const result = await getOperators(query);

  return <OperatorsView query={query} result={result} />;
}
