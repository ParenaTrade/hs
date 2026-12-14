import { Suspense } from "react";
import type { Metadata } from "next";
import { getSetting } from "@/lib/data/settings";
import { ListSkeleton } from "@/components/ui/list-skeleton";
import { VerificationSettingsView } from "./view";

export const metadata: Metadata = { title: "Doğrulama Ayarları" };

interface VerificationValue {
  sms?: Array<{ id: string; enabled?: boolean; channel?: string; updated?: string }>;
  mail?: Array<{ id: string; enabled?: boolean; channel?: string; updated?: string }>;
}

export default function VerificationSettingsPage() {
  return (
    <div className="mx-auto max-w-[1440px]">
      <Suspense fallback={<ListSkeleton />}>
        <VerificationSettingsSection />
      </Suspense>
    </div>
  );
}

async function VerificationSettingsSection() {
  const verification = await getSetting<VerificationValue>("verification");
  return <VerificationSettingsView initial={verification} />;
}
