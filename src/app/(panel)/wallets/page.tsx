import { Suspense } from "react";
import type { Metadata } from "next";
import { getWallets, type WalletQuery } from "@/lib/data/wallets";
import { ListSkeleton } from "@/components/ui/list-skeleton";
import { WalletsView } from "./view";

export const metadata: Metadata = { title: "Cüzdanlar" };

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default function WalletsPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <div className="mx-auto max-w-[1440px]">
      <Suspense fallback={<ListSkeleton />}>
        <WalletsSection searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function WalletsSection({ searchParams }: { searchParams: SearchParams }) {
  const sp = await searchParams;
  const str = (k: string) => (typeof sp[k] === "string" ? (sp[k] as string) : undefined);

  const query: WalletQuery = {
    search: str("q"),
    page: Number(str("page") ?? 1) || 1,
    pageSize: Number(str("size") ?? 20) || 20,
  };

  const result = await getWallets(query);

  return <WalletsView query={query} result={result} />;
}
