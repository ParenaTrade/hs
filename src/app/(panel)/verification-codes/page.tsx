import { Suspense } from "react";
import type { Metadata } from "next";
import { getCodes, type CodeQuery } from "@/lib/data/codes";
import { ListSkeleton } from "@/components/ui/list-skeleton";
import { CodesView } from "./view";

export const metadata: Metadata = { title: "Onay Kodları" };

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default function VerificationCodesPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <div className="mx-auto max-w-[1440px]">
      <Suspense fallback={<ListSkeleton />}>
        <CodesSection searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function CodesSection({ searchParams }: { searchParams: SearchParams }) {
  const sp = await searchParams;
  const str = (k: string) => (typeof sp[k] === "string" ? (sp[k] as string) : undefined);

  const query: CodeQuery = {
    purpose: str("purpose") ?? "all",
    from: str("from"),
    to: str("to"),
    search: str("q"),
    page: Number(str("page") ?? 1) || 1,
    pageSize: Number(str("size") ?? 20) || 20,
  };

  const result = await getCodes(query);

  return <CodesView query={query} result={result} />;
}
