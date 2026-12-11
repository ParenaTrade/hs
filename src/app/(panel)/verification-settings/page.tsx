import type { Metadata } from "next";
import { VerificationSettingsView } from "./view";

export const metadata: Metadata = { title: "Doğrulama Ayarları" };

export default function VerificationSettingsPage() {
  return (
    <div className="mx-auto max-w-[1440px]">
      <VerificationSettingsView />
    </div>
  );
}
