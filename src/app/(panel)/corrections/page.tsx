import { Suspense } from "react";
import type { Metadata } from "next";
import { getCorrections, type CorrectionQuery } from "@/lib/data/corrections";
import { ListSkeleton } from "@/components/ui/list-skeleton";
import { CorrectionsView } from "./view";

export const metadata: Metadata = { title: "Bakiye Düzeltmeleri" };

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default function CorrectionsPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <div className="mx-auto max-w-[1440px]">
      <Suspense fallback={<ListSkeleton />}>
        <CorrectionsSection searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function CorrectionsSection({ searchParams }: { searchParams: SearchParams }) {
  const sp = await searchParams;
  const str = (k: string) => (typeof sp[k] === "string" ? (sp[k] as string) : undefined);

  const query: CorrectionQuery = {
    direction: str("direction") ?? "all",
    from: str("from"),
    to: str("to"),
    min: str("min"),
    max: str("max"),
    page: Number(str("page") ?? 1) || 1,
    pageSize: Number(str("size") ?? 20) || 20,
  };

  const result = await getCorrections(query);

  return <CorrectionsView query={query} result={result} />;
}
