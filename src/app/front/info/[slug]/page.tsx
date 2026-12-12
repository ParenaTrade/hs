import { Suspense } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { INFO_PAGE_SLUGS } from "@/lib/info-pages";
import { FrontShell } from "../../shell";
import { InfoPageView } from "./view";

type Params = Promise<{ slug: string }>;

/** Bilinen Hakkımızda alt sayfalarını derleme anında oluştur. */
export function generateStaticParams() {
  return INFO_PAGE_SLUGS.map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { slug } = await params;
  const page = INFO_PAGE_SLUGS.find((p) => p.slug === slug);
  return {
    title: page ? `${page.title} — Heraklesbet` : "Heraklesbet",
    description: `Heraklesbet ${page?.title ?? "bilgi sayfası"}.`,
  };
}

/**
 * /front/info/[slug] — Hakkımızda alt sayfaları.
 * İçerik admin panelindeki "Site İçeriği > Hakkımızda Sayfaları" bölümünden yönetilir
 * (FrontContent.infoPages → localStorage hb_front_content_v2).
 *
 * `params` Suspense altındaki yaprakta okunur; böylece App Shell tüm
 * Hakkımızda bağlantıları arasında ortak kalır (instant navigation).
 */
export default function InfoPage({ params }: { params: Params }) {
  return (
    <FrontShell>
      <Suspense fallback={<InfoPageSkeleton />}>
        <InfoPageLeaf params={params} />
      </Suspense>
    </FrontShell>
  );
}

async function InfoPageLeaf({ params }: { params: Params }) {
  const { slug } = await params;
  if (!INFO_PAGE_SLUGS.some((p) => p.slug === slug)) notFound();
  return <InfoPageView slug={slug} />;
}

function InfoPageSkeleton() {
  return (
    <div className="grid gap-5 lg:grid-cols-[260px_minmax(0,1fr)]">
      <div className="h-72 animate-pulse rounded-xl border border-[#1c3a5e] bg-[#0d2142]" />
      <div className="h-72 animate-pulse rounded-xl border border-[#1c3a5e] bg-[#0d2142]" />
    </div>
  );
}
