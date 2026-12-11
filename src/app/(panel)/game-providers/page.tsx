import { Suspense } from "react";
import type { Metadata } from "next";
import { getProviders, type ProviderQuery } from "@/lib/data/providers";
import { ListSkeleton } from "@/components/ui/list-skeleton";
import { ProvidersView } from "./view";

export const metadata: Metadata = { title: "Oyun Sağlayıcıları" };

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default function GameProvidersPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <div className="mx-auto max-w-[1440px]">
      <Suspense fallback={<ListSkeleton />}>
        <ProvidersSection searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function ProvidersSection({ searchParams }: { searchParams: SearchParams }) {
  const sp = await searchParams;
  const str = (k: string) => (typeof sp[k] === "string" ? (sp[k] as string) : undefined);

  const query: ProviderQuery = {
    status: str("status") ?? "all",
    search: str("q"),
    page: Number(str("page") ?? 1) || 1,
    pageSize: Number(str("size") ?? 20) || 20,
  };

  const result = await getProviders(query);

  return <ProvidersView query={query} result={result} />;
}
