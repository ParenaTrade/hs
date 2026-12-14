import { Suspense } from "react";
import type { Metadata } from "next";
import { getPermissionTemplates } from "@/lib/data/permission-templates";
import { ListSkeleton } from "@/components/ui/list-skeleton";
import { PermissionTemplatesView } from "./view";

export const metadata: Metadata = { title: "Yetki Şablonları" };

export default function PermissionTemplatesPage() {
  return (
    <div className="mx-auto max-w-[1440px]">
      <Suspense fallback={<ListSkeleton />}>
        <PermissionTemplatesSection />
      </Suspense>
    </div>
  );
}

async function PermissionTemplatesSection() {
  const { rows, isDemo } = await getPermissionTemplates();
  return <PermissionTemplatesView initial={rows} isDemo={isDemo} />;
}
