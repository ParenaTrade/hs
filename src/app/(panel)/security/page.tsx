import { Suspense } from "react";
import type { Metadata } from "next";
import { getSecurityData } from "@/lib/data/security";
import { SecurityView } from "./view";

export const metadata: Metadata = { title: "Güvenlik (2FA)" };

export default async function SecurityPage() {
  const data = await getSecurityData();

  return (
    <div className="mx-auto max-w-[1440px]">
      <Suspense>
        <SecurityView data={data} />
      </Suspense>
    </div>
  );
}
