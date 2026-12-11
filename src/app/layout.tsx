import type { Metadata } from "next";
import "./globals.css";
import { ThemeProvider } from "@/components/theme-provider";

export const metadata: Metadata = {
  title: {
    default: "Heraklesbet Admin",
    template: "%s · Heraklesbet Admin",
  },
  description: "Operatör yönetim paneli — finans, üyeler, oyun & bahis, pazarlama.",
  icons: {
    icon: [
      { url: "/heraklesbet/logo-icon.png", type: "image/png" },
      { url: "/heraklesbet/logo-icon.webp", type: "image/webp" },
    ],
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="tr" className="h-full" suppressHydrationWarning>
      <body className="min-h-full bg-canvas font-sans text-fg antialiased">
        <ThemeProvider>{children}</ThemeProvider>
      </body>
    </html>
  );
}
