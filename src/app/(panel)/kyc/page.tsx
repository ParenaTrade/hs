import { Suspense } from "react";
import type { Metadata } from "next";
import { getKycDocs, type KycQuery } from "@/lib/data/kyc";
import { ListSkeleton } from "@/components/ui/list-skeleton";
import { KycView } from "./view";

export const metadata: Metadata = { title: "Kimlik Doğrulama" };

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default function KycPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <div className="mx-auto max-w-[1440px]">
      {/* Veri erişimi Suspense içinde: statik kabuk anında boyanır, liste stream edilir. */}
      <Suspense fallback={<ListSkeleton />}>
        <KycSection searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function KycSection({ searchParams }: { searchParams: SearchParams }) {
  const sp = await searchParams;
  const str = (k: string) => (typeof sp[k] === "string" ? (sp[k] as string) : undefined);

  const query: KycQuery = {
    status: str("status") ?? "pending",
    docType: str("doc") || undefined,
    from: str("from"),
    to: str("to"),
    page: Number(str("page") ?? 1) || 1,
    pageSize: Number(str("size") ?? 20) || 20,
  };

  const result = await getKycDocs(query);

  return <KycView query={query} result={result} />;
}
