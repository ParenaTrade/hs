import { Suspense } from "react";
import type { Metadata } from "next";
import { getMembers, type MemberQuery } from "@/lib/data/members";
import { ListSkeleton } from "@/components/ui/list-skeleton";
import { MembersView } from "./view";

export const metadata: Metadata = { title: "Müşteriler" };

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default function UsersPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <div className="mx-auto max-w-[1440px]">
      {/* Veri erişimi Suspense içinde: statik kabuk anında boyanır, liste stream edilir. */}
      <Suspense fallback={<ListSkeleton />}>
        <UsersSection searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function UsersSection({ searchParams }: { searchParams: SearchParams }) {
  const sp = await searchParams;
  const str = (k: string) => (typeof sp[k] === "string" ? (sp[k] as string) : undefined);

  const query: MemberQuery = {
    search: str("q"),
    status: str("status") ?? "all",
    verification: str("verify") ?? "all",
    from: str("from"),
    to: str("to"),
    minBalance: str("min"),
    maxBalance: str("max"),
    sort: str("sort") === "balance" ? "balance" : "created",
    page: Number(str("page") ?? 1) || 1,
    pageSize: Number(str("size") ?? 20) || 20,
  };

  const result = await getMembers(query);

  return <MembersView query={query} result={result} />;
}
