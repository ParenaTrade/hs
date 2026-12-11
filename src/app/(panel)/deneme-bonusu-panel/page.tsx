import { Suspense } from "react";
import type { Metadata } from "next";
import { getDeneme, type DenemeQuery } from "@/lib/data/deneme";
import { ListSkeleton } from "@/components/ui/list-skeleton";
import { DenemeView } from "./view";

export const metadata: Metadata = { title: "Deneme Bonusu Paneli" };

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default function DenemePage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <div className="mx-auto max-w-[1440px]">
      <Suspense fallback={<ListSkeleton />}>
        <DenemeSection searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function DenemeSection({ searchParams }: { searchParams: SearchParams }) {
  const sp = await searchParams;
  const str = (k: string) => (typeof sp[k] === "string" ? (sp[k] as string) : undefined);

  const query: DenemeQuery = {
    status: str("status") ?? "all",
    from: str("from"),
    to: str("to"),
    search: str("q"),
    page: Number(str("page") ?? 1) || 1,
    pageSize: Number(str("size") ?? 20) || 20,
  };

  const result = await getDeneme(query);

  return <DenemeView query={query} result={result} />;
}
