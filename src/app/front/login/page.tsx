import type { Metadata } from "next";
import { Suspense } from "react";
import { LoginView } from "./view";

export const metadata: Metadata = {
  title: "Giriş Yap — Heraklesbet",
  description: "Heraklesbet oyuncu girişi ve üyelik kayıt formu.",
};

/** Oyuncu giriş sayfası — useSearchParams Suspense içinde olmalı */
export default function FrontLoginPage() {
  return (
    <Suspense fallback={null}>
      <LoginView />
    </Suspense>
  );
}
