import { Suspense } from "react";
import type { Metadata } from "next";
import { getVipLevels } from "@/lib/data/vip";
import { VipLevelsView } from "./view";

export const metadata: Metadata = { title: "VIP Seviyeleri" };

export default async function VipLevelsPage() {
  const result = await getVipLevels({ page: 1, pageSize: 50 });

  return (
    <div className="mx-auto max-w-[1440px]">
      <Suspense>
        <VipLevelsView rows={result.rows} />
      </Suspense>
    </div>
  );
}
