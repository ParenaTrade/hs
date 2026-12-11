import { Suspense } from "react";
import type { Metadata } from "next";
import { getPaymentMethods, type PaymentMethodQuery } from "@/lib/data/payment-methods";
import { ListSkeleton } from "@/components/ui/list-skeleton";
import { PaymentMethodsView } from "./view";

export const metadata: Metadata = { title: "Ödeme Yöntemleri" };

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default function PaymentMethodsPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <div className="mx-auto max-w-[1440px]">
      <Suspense fallback={<ListSkeleton />}>
        <PaymentMethodsSection searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function PaymentMethodsSection({ searchParams }: { searchParams: SearchParams }) {
  const sp = await searchParams;
  const str = (k: string) => (typeof sp[k] === "string" ? (sp[k] as string) : undefined);

  const query: PaymentMethodQuery = {
    kind: str("kind") ?? "all",
    enabled: str("enabled") ?? "all",
    search: str("q"),
    page: Number(str("page") ?? 1) || 1,
    pageSize: Number(str("size") ?? 20) || 20,
  };

  const result = await getPaymentMethods(query);

  return <PaymentMethodsView query={query} result={result} />;
}
