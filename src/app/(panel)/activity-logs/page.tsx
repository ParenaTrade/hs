import { Suspense } from "react";
import type { Metadata } from "next";
import { getActivity, type ActivityQuery } from "@/lib/data/activity";
import { ListSkeleton } from "@/components/ui/list-skeleton";
import { ActivityView } from "./view";

export const metadata: Metadata = { title: "Aktivite Kayıtları" };

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default function ActivityLogsPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <div className="mx-auto max-w-[1440px]">
      <Suspense fallback={<ListSkeleton />}>
        <ActivitySection searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function ActivitySection({ searchParams }: { searchParams: SearchParams }) {
  const sp = await searchParams;
  const str = (k: string) => (typeof sp[k] === "string" ? (sp[k] as string) : undefined);

  const query: ActivityQuery = {
    action: str("action") ?? "all",
    operator: str("operator") ?? "all",
    from: str("from"),
    to: str("to"),
    search: str("q"),
    page: Number(str("page") ?? 1) || 1,
    pageSize: Number(str("size") ?? 20) || 20,
  };

  const result = await getActivity(query);

  return <ActivityView query={query} result={result} />;
}
