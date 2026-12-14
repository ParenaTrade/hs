import { Suspense } from "react";
import type { Metadata } from "next";
import { getSetting } from "@/lib/data/settings";
import { ListSkeleton } from "@/components/ui/list-skeleton";
import { SmsSettingsView } from "./view";

export const metadata: Metadata = { title: "SMS Ayarları" };

export default function SmsSettingsPage() {
  return (
    <div className="mx-auto max-w-[1440px]">
      <Suspense fallback={<ListSkeleton />}>
        <SmsSettingsSection />
      </Suspense>
    </div>
  );
}

async function SmsSettingsSection() {
  const sms = await getSetting<Record<string, unknown>>("sms");
  return <SmsSettingsView initial={sms} />;
}
