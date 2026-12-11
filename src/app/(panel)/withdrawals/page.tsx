import { Suspense } from "react";
import type { Metadata } from "next";
import { getTransactions, type TxnQuery } from "@/lib/data/transactions";
import { TxnList } from "@/components/finance/txn-list";
import { ListSkeleton } from "@/components/ui/list-skeleton";

export const metadata: Metadata = { title: "Çekim Talepleri" };

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

const DESCRIPTION =
  "Onaylanan çekimler ilgili ödeme sağlayıcısına iletilir. Günlük çekim limitleri Ödeme Yöntemleri sayfasından yönetilir.";

export default function WithdrawalsPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <div className="mx-auto max-w-[1440px]">
      {/* Veri erişimi Suspense içinde: statik kabuk anında boyanır, liste stream edilir. */}
      <Suspense fallback={<ListSkeleton />}>
        <WithdrawalSection searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function WithdrawalSection({ searchParams }: { searchParams: SearchParams }) {
  const sp = await searchParams;
  const str = (k: string) => (typeof sp[k] === "string" ? (sp[k] as string) : undefined);

  const query: TxnQuery = {
    status: str("status") ?? "pending",
    search: str("q"),
    from: str("from"),
    to: str("to"),
    min: str("min"),
    max: str("max"),
    page: Number(str("page") ?? 1) || 1,
    pageSize: Number(str("size") ?? 20) || 20,
  };

  const result = await getTransactions("withdrawal", query);

  return (
    <TxnList
      title="Çekim Talepleri"
      description={DESCRIPTION}
      type="withdrawal"
      query={query}
      result={result}
    />
  );
}
