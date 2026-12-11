import type { Metadata } from "next";
import { MobileAppView } from "./view";

export const metadata: Metadata = { title: "Mobil Uygulama" };

export default function MobileAppPage() {
  return (
    <div className="mx-auto max-w-[1440px]">
      <MobileAppView />
    </div>
  );
}
