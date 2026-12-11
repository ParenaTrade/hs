import { Suspense } from "react";
import type { Metadata } from "next";
import { getOnline, type OnlineQuery } from "@/lib/data/online";
import { ListSkeleton } from "@/components/ui/list-skeleton";
import { OnlineView } from "./view";

export const metadata: Metadata = { title: "Çevrimiçi Üyeler" };

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default function OnlineMembersPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <div className="mx-auto max-w-[1440px]">
      <Suspense fallback={<ListSkeleton />}>
        <OnlineSection searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function OnlineSection({ searchParams }: { searchParams: SearchParams }) {
  const sp = await searchParams;
  const str = (k: string) => (typeof sp[k] === "string" ? (sp[k] as string) : undefined);

  const query: OnlineQuery = {
    tab: str("tab") ?? "player",
    page: Number(str("page") ?? 1) || 1,
    pageSize: Number(str("size") ?? 20) || 20,
  };

  const result = await getOnline(query);

  return <OnlineView query={query} result={result} />;
}
