import { Suspense } from "react";
import type { Metadata } from "next";
import { getCategories, type CategoryQuery } from "@/lib/data/categories";
import { ListSkeleton } from "@/components/ui/list-skeleton";
import { CategoriesView } from "./view";

export const metadata: Metadata = { title: "Oyun Kategorileri" };

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default function GameCategoriesPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <div className="mx-auto max-w-[1440px]">
      <Suspense fallback={<ListSkeleton />}>
        <CategoriesSection searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function CategoriesSection({ searchParams }: { searchParams: SearchParams }) {
  const sp = await searchParams;
  const str = (k: string) => (typeof sp[k] === "string" ? (sp[k] as string) : undefined);

  const query: CategoryQuery = {
    kind: str("kind") ?? "all",
    visible: str("visible") ?? "all",
    search: str("q"),
    page: Number(str("page") ?? 1) || 1,
    pageSize: Number(str("size") ?? 20) || 20,
  };

  const result = await getCategories(query);

  return <CategoriesView query={query} result={result} />;
}
