import { Suspense } from "react";
import type { Metadata } from "next";
import { getScratchData } from "@/lib/data/scratch";
import { KaziKazanView } from "./view";

export const metadata: Metadata = { title: "Kazı Kazan" };

export default async function KaziKazanPage() {
  const data = await getScratchData();

  return (
    <div className="mx-auto max-w-[1440px]">
      <Suspense>
        <KaziKazanView initial={data} />
      </Suspense>
    </div>
  );
}
