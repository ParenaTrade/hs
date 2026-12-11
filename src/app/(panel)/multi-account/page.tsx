import { Suspense } from "react";
import type { Metadata } from "next";
import { getMultiAccounts, type MultiQuery } from "@/lib/data/multi-account";
import { ListSkeleton } from "@/components/ui/list-skeleton";
import { MultiAccountView } from "./view";

export const metadata: Metadata = { title: "Çoklu Hesap Tespiti" };

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default function MultiAccountPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <div className="mx-auto max-w-[1440px]">
      <Suspense fallback={<ListSkeleton />}>
        <MultiSection searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function MultiSection({ searchParams }: { searchParams: SearchParams }) {
  const sp = await searchParams;
  const str = (k: string) => (typeof sp[k] === "string" ? (sp[k] as string) : undefined);

  const query: MultiQuery = {
    status: str("status") ?? "all",
    reason: str("reason") ?? "all",
    from: str("from"),
    to: str("to"),
    search: str("q"),
    page: Number(str("page") ?? 1) || 1,
    pageSize: Number(str("size") ?? 20) || 20,
  };

  const result = await getMultiAccounts(query);

  return <MultiAccountView query={query} result={result} />;
}
