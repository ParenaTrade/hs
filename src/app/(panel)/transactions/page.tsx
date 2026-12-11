import { Suspense } from "react";
import type { Metadata } from "next";
import { getLedger, type LedgerQuery } from "@/lib/data/ledger";
import { ListSkeleton } from "@/components/ui/list-skeleton";
import { LedgerView } from "./view";

export const metadata: Metadata = { title: "İşlem Defteri" };

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default function LedgerPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <div className="mx-auto max-w-[1440px]">
      <Suspense fallback={<ListSkeleton />}>
        <LedgerSection searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function LedgerSection({ searchParams }: { searchParams: SearchParams }) {
  const sp = await searchParams;
  const str = (k: string) => (typeof sp[k] === "string" ? (sp[k] as string) : undefined);

  const query: LedgerQuery = {
    from: str("from"),
    to: str("to"),
    status: str("status") ?? "all",
    kind: str("kind") ?? "all",
    method: str("method") ?? "all",
    search: str("q"),
    page: Number(str("page") ?? 1) || 1,
    pageSize: Number(str("size") ?? 20) || 20,
  };

  const result = await getLedger(query);

  return <LedgerView query={query} result={result} />;
}
