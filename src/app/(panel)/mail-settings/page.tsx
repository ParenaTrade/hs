import { Suspense } from "react";
import type { Metadata } from "next";
import { getSetting } from "@/lib/data/settings";
import { ListSkeleton } from "@/components/ui/list-skeleton";
import { MailSettingsView } from "./view";

export const metadata: Metadata = { title: "SMTP Ayarları" };

export default function MailSettingsPage() {
  return (
    <div className="mx-auto max-w-[1440px]">
      <Suspense fallback={<ListSkeleton />}>
        <MailSettingsSection />
      </Suspense>
    </div>
  );
}

async function MailSettingsSection() {
  const smtp = await getSetting<Record<string, unknown>>("smtp");
  return <MailSettingsView initial={smtp} />;
}
