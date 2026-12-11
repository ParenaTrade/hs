import type { Metadata } from "next";
import { PermissionTemplatesView } from "./view";

export const metadata: Metadata = { title: "Yetki Şablonları" };

export default function PermissionTemplatesPage() {
  return (
    <div className="mx-auto max-w-[1440px]">
      <PermissionTemplatesView />
    </div>
  );
}
