import { redirect } from "next/navigation";

/**
 * Kök adres — Madde 1.
 * https://heraklesbet.vercel.app/ adresine girildiğinde oyuncu ana sayfası (/front) açılır.
 * (proxy.ts içinde de yönlendirilir; bu sayfa proxy devre dışı kalırsa yedektir.)
 */
export default function RootPage() {
  redirect("/front");
}
