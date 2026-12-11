import type { Metadata } from "next";
import { SmsSettingsView } from "./view";

export const metadata: Metadata = { title: "SMS Ayarları" };

export default function SmsSettingsPage() {
  return (
    <div className="mx-auto max-w-[1440px]">
      <SmsSettingsView />
    </div>
  );
}
