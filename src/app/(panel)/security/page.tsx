import type { Metadata } from "next";
import { SecurityView } from "./view";

export const metadata: Metadata = { title: "Güvenlik (2FA)" };

export default function SecurityPage() {
  return (
    <div className="mx-auto max-w-[1440px]">
      <SecurityView />
    </div>
  );
}
