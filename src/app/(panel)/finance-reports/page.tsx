import { Suspense } from "react";
import type { Metadata } from "next";
import { getFinanceReports, type FinanceReportQuery } from "@/lib/data/finance-reports";
import { ListSkeleton } from "@/components/ui/list-skeleton";
import { FinanceReportsView } from "./view";

export const metadata: Metadata = { title: "Finans Raporları" };

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default function FinanceReportsPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <div className="mx-auto max-w-[1440px]">
      <Suspense fallback={<ListSkeleton />}>
        <FinanceSection searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function FinanceSection({ searchParams }: { searchParams: SearchParams }) {
  const sp = await searchParams;
  const str = (k: string) => (typeof sp[k] === "string" ? (sp[k] as string) : undefined);

  const query: FinanceReportQuery = {
    from: str("from"),
    to: str("to"),
    page: Number(str("page") ?? 1) || 1,
    pageSize: Number(str("size") ?? 20) || 20,
  };

  const result = await getFinanceReports(query);

  return <FinanceReportsView query={query} result={result} />;
}
