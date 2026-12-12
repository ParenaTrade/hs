import type { Metadata } from "next";
import { FrontShell } from "../shell";
import { PanelView } from "./view";

export const metadata: Metadata = {
  title: "Üye Paneli — Heraklesbet",
  description: "Hesabınız: bakiye, yatır-çek, bonus, freespin, KYC ve profil.",
};

/**
 * /front/panel — oyuncu (üye) paneli.
 * Oturum yoksa giriş sayfasına yönlendirilir; veri /api/member/me'den gelir.
 */
export default function PanelPage() {
  return (
    <FrontShell>
      <PanelView />
    </FrontShell>
  );
}
