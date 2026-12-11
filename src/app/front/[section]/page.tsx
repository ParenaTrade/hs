import { Suspense } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { FRONT_SECTIONS, getSection } from "@/lib/front-sections";
import { FrontShell } from "../shell";
import { SectionBody } from "./view";

type Params = Promise<{ section: string }>;

/** Bilinen tüm ön yüz bölümlerini derleme anında oluştur. */
export function generateStaticParams() {
  return FRONT_SECTIONS.map((s) => ({ section: s.slug }));
}

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { section } = await params;
  const s = getSection(section);
  return {
    title: s ? `${s.title} — Heraklesbet` : "Heraklesbet",
    description: s?.lead,
  };
}

/**
 * /front/[section] — Spor Bahisleri, Canlı Bahis, Kiron, Promosyonlar vb.
 * Kabuk (ticker/üst bar/menü/footer) ortak App Shell'de kalır; URL'e bağlı
 * içerik Suspense altında akar (Next 16 instant-navigation kuralı).
 */
export default function SectionPage({ params }: { params: Params }) {
  return (
    <FrontShell>
      <Suspense fallback={<SectionFallback />}>
        <SectionContent params={params} />
      </Suspense>
    </FrontShell>
  );
}

async function SectionContent({ params }: { params: Params }) {
  const { section } = await params;
  const s = getSection(section);
  if (!s) notFound();
  return <SectionBody section={s} />;
}

/** İçerik akarken görünen, sayfa iskeletini taklit eden yer tutucu. */
function SectionFallback() {
  return (
    <div className="animate-pulse" aria-hidden>
      <div className="h-3 w-28 rounded bg-[#1c3a5e]" />
      <div className="mt-2 h-9 w-64 rounded bg-[#1c3a5e]" />
      <div className="mt-3 h-4 w-[420px] max-w-full rounded bg-[#16345c]" />
      <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {[0, 1, 2].map((i) => (
          <div key={i} className="h-44 rounded-xl bg-[#0f2748]" />
        ))}
      </div>
    </div>
  );
}
