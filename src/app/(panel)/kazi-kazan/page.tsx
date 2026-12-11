import type { Metadata } from "next";
import { KaziKazanView } from "./view";

export const metadata: Metadata = { title: "Kazı Kazan" };

export default function KaziKazanPage() {
  return (
    <div className="mx-auto max-w-[1440px]">
      <KaziKazanView />
    </div>
  );
}
