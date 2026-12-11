"use client";

import { Suspense, useState } from "react";
import { Sidebar } from "@/components/sidebar";
import { Topbar } from "@/components/topbar";
import { ToastProvider } from "@/components/ui/toast";

/**
 * Panel iskeleti: sabit koyu sidebar + sticky topbar + içerik alanı.
 * Sidebar/Topbar usePathname kullanır; dinamik rotalarda prerender kabuğu
 * içinde Suspense ile akıtılır (Next.js cacheComponents kuralı).
 */
export default function PanelLayout({ children }: { children: React.ReactNode }) {
  const [sidebarOpen, setSidebarOpen] = useState(false);

  return (
    <ToastProvider>
      <div className="min-h-screen bg-canvas">
        <Suspense
          fallback={
            <div
              aria-hidden
              className="fixed inset-y-0 left-0 z-50 hidden w-60 bg-sidebar lg:block"
            />
          }
        >
          <Sidebar open={sidebarOpen} onClose={() => setSidebarOpen(false)} />
        </Suspense>
        <div className="flex min-h-screen flex-col lg:pl-60">
          <Suspense
            fallback={<div aria-hidden className="sticky top-0 z-30 h-14 border-b border-line bg-surface" />}
          >
            <Topbar onMenuClick={() => setSidebarOpen(true)} onlineCount={4} />
          </Suspense>
          <main className="flex-1 px-3 py-4 sm:px-6 sm:py-6">{children}</main>
        </div>
      </div>
    </ToastProvider>
  );
}
