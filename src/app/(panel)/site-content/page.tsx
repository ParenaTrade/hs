import type { Metadata } from "next";
import { SiteContentView } from "./view";

export const metadata: Metadata = { title: "Site İçeriği" };

export default function SiteContentPage() {
  return (
    <div className="mx-auto max-w-[1440px]">
      <SiteContentView />
    </div>
  );
}
