import { Suspense } from "react";
import type { Metadata } from "next";
import { getPayouts, type PayoutQuery } from "@/lib/data/payouts";
import { ListSkeleton } from "@/components/ui/list-skeleton";
import { PayoutsView } from "./view";

export const metadata: Metadata = { title: "Ortak Ödemeleri" };

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default function AffiliatePayoutsPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <div className="mx-auto max-w-[1440px]">
      <Suspense fallback={<ListSkeleton />}>
        <PayoutsSection searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function PayoutsSection({ searchParams }: { searchParams: SearchParams }) {
  const sp = await searchParams;
  const str = (k: string) => (typeof sp[k] === "string" ? (sp[k] as string) : undefined);

  const query: PayoutQuery = {
    status: str("status") ?? "all",
    method: str("method") ?? "all",
    from: str("from"),
    to: str("to"),
    search: str("q"),
    page: Number(str("page") ?? 1) || 1,
    pageSize: Number(str("size") ?? 20) || 20,
  };

  const result = await getPayouts(query);

  return <PayoutsView query={query} result={result} />;
}
