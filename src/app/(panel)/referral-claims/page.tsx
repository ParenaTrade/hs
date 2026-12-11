import { Suspense } from "react";
import type { Metadata } from "next";
import { getReferralClaims, type ReferralQuery } from "@/lib/data/referrals";
import { ListSkeleton } from "@/components/ui/list-skeleton";
import { ReferralClaimsView } from "./view";

export const metadata: Metadata = { title: "Referans Talepleri" };

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default function ReferralClaimsPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <div className="mx-auto max-w-[1440px]">
      <Suspense fallback={<ListSkeleton />}>
        <ReferralSection searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function ReferralSection({ searchParams }: { searchParams: SearchParams }) {
  const sp = await searchParams;
  const str = (k: string) => (typeof sp[k] === "string" ? (sp[k] as string) : undefined);

  const query: ReferralQuery = {
    status: str("status") ?? "all",
    from: str("from"),
    to: str("to"),
    search: str("q"),
    page: Number(str("page") ?? 1) || 1,
    pageSize: Number(str("size") ?? 20) || 20,
  };

  const result = await getReferralClaims(query);

  return <ReferralClaimsView query={query} result={result} />;
}
