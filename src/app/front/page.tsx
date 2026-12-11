import type { Metadata } from "next";
import { FrontView } from "./view";

export const metadata: Metadata = {
  title: { absolute: "Heraklesbet — Spor Bahisleri, Canlı Bahis ve Casino" },
  description:
    "Heraklesbet oyuncu ön yüzü: spor bahisleri, canlı bahis, slot casino, canlı casino, sanal bahisler ve promosyonlar.",
};

/** Oyuncu ön yüz ana sayfası — Heraklesbet lacivert + cyan + altın tema */
export default function FrontPage() {
  return <FrontView />;
}
