import { Suspense } from "react";
import type { Metadata } from "next";
import { getSetting } from "@/lib/data/settings";
import { ListSkeleton } from "@/components/ui/list-skeleton";
import { MobileAppView } from "./view";

export const metadata: Metadata = { title: "Mobil Uygulama" };

interface MobileAppValue {
  ios?: { enabled?: boolean; url?: string; minVersion?: string };
  android?: { enabled?: boolean; url?: string; minVersion?: string };
}

export default function MobileAppPage() {
  return (
    <div className="mx-auto max-w-[1440px]">
      <Suspense fallback={<ListSkeleton />}>
        <MobileAppSection />
      </Suspense>
    </div>
  );
}

async function MobileAppSection() {
  const mobileApp = await getSetting<MobileAppValue>("mobile_app");
  return <MobileAppView initial={mobileApp} />;
}
