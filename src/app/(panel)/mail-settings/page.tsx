import type { Metadata } from "next";
import { MailSettingsView } from "./view";

export const metadata: Metadata = { title: "SMTP Ayarları" };

export default function MailSettingsPage() {
  return (
    <div className="mx-auto max-w-[1440px]">
      <MailSettingsView />
    </div>
  );
}
