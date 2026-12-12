"use client";

// Hakkımızda alt sayfası — /front/info/[slug].
// İçerik FrontContent.infoPages'ten gelir (admin panelinde düzenlenebilir).

import Link from "next/link";
import { ArrowLeft, ChevronRight, LifeBuoy, Mail, MessageCircle } from "lucide-react";
import { useFrontContent } from "@/lib/front-content";
import { INFO_PAGE_SLUGS, findInfoPage } from "@/lib/info-pages";

export function InfoPageView({ slug }: { slug: string }) {
  const [content] = useFrontContent();
  const page = findInfoPage(content.infoPages ?? [], slug);
  const current = INFO_PAGE_SLUGS.find((p) => p.slug === slug);
  const title = page?.title ?? current?.title ?? "Bilgi";
  const body = page?.body ?? "Bu sayfa için içerik hazırlanıyor.";

  return (
    <div className="grid gap-5 lg:grid-cols-[260px_minmax(0,1fr)]">
      {/* Sol: alt menü */}
      <aside className="self-start rounded-xl border border-[#1c3a5e] bg-[#0d2142] p-3">
        <p className="mb-2 px-2 text-[12px] font-black tracking-[0.18em] text-[#e8b84b]">
          HAKKIMIZDA
        </p>
        <nav className="flex flex-col gap-0.5">
          {INFO_PAGE_SLUGS.map((p) => {
            const active = p.slug === slug;
            return (
              <Link
                key={p.slug}
                href={`/front/info/${p.slug}`}
                className={`flex items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-[13px] transition-colors ${
                  active
                    ? "bg-[#33e0f2] font-bold text-[#061224]"
                    : "text-[#9db4d4] hover:bg-white/10 hover:text-white"
                }`}
              >
                <span className="truncate">{p.title}</span>
                <ChevronRight className="size-3.5 shrink-0 opacity-60" />
              </Link>
            );
          })}
        </nav>
      </aside>

      {/* Sağ: içerik */}
      <article className="min-w-0 rounded-xl border border-[#1c3a5e] bg-[#0d2142] p-5">
        <nav className="mb-3 flex items-center gap-1.5 text-[12.5px] text-[#7e97bd]">
          <Link href="/front" className="transition-colors hover:text-[#33e0f2]">
            Ana Sayfa
          </Link>
          <span>/</span>
          <Link href="/front/info/hakkimizda" className="transition-colors hover:text-[#33e0f2]">
            Hakkımızda
          </Link>
          <span>/</span>
          <span className="text-[#9db4d4]">{title}</span>
        </nav>

        <div className="mb-1 text-[12px] font-black tracking-[0.25em] text-[#33e0f2]">ABOUT</div>
        <h1 className="text-2xl font-black leading-tight sm:text-3xl">{title}</h1>

        <div className="mt-4 space-y-4 text-[14.5px] leading-relaxed text-[#c7d6ec]">
          {body.split(/\n\s*\n/).map((para, i) => (
            <p key={i}>{para}</p>
          ))}
        </div>

        <div className="mt-6 flex flex-wrap gap-2 border-t border-[#1c3a5e] pt-4">
          <Link
            href="/front/contact"
            className="inline-flex h-9 items-center gap-1.5 rounded-[5px] border border-[#1c3a5e] px-3.5 text-[13px] font-medium text-[#9db4d4] transition-colors hover:border-[#33e0f2] hover:text-white"
          >
            <Mail className="size-3.5" /> İletişim
          </Link>
          <button
            type="button"
            onClick={() => {
              window.dispatchEvent(new CustomEvent("hb:open-support"));
            }}
            className="inline-flex h-9 items-center gap-1.5 rounded-[5px] bg-[#33e0f2] px-3.5 text-[13px] font-bold text-[#061224] transition-colors hover:bg-[#5feaf8]"
          >
            <LifeBuoy className="size-3.5" /> Canlı Destek
          </button>
          <Link
            href="/front/faq"
            className="inline-flex h-9 items-center gap-1.5 rounded-[5px] border border-[#1c3a5e] px-3.5 text-[13px] font-medium text-[#9db4d4] transition-colors hover:border-[#33e0f2] hover:text-white"
          >
            <MessageCircle className="size-3.5" /> SSS
          </Link>
          <Link
            href="/front/info/hakkimizda"
            className="inline-flex h-9 items-center gap-1.5 rounded-[5px] px-3.5 text-[13px] text-[#7e97bd] transition-colors hover:text-white"
          >
            <ArrowLeft className="size-3.5" /> Hakkımızda'ya dön
          </Link>
        </div>
      </article>
    </div>
  );
}
