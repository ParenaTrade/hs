"use client";

import { Download, FileSpreadsheet, type LucideIcon } from "lucide-react";
import { useToast } from "./toast";

/**
 * CSV / Excel indirme buton çifti — listedeki veriyi dışa aktarır.
 * Demo modunda bildirim gösterir; Supabase bağlandığında gerçek indirmeye bağlanır.
 */
export function ExportActions({
  scope = "liste",
  formats = ["csv", "excel"],
}: {
  /** Bildirimde hangi kapsamın aktarıldığı (ör. "işlem defteri"). */
  scope?: string;
  formats?: Array<"csv" | "excel">;
}) {
  const toast = useToast();

  const run = (label: string) => {
    toast.success(`${scope} ${label} olarak indirildi (demo).`);
  };

  const btn =
    "inline-flex items-center gap-1.5 rounded-md border border-line bg-surface px-3 py-1.5 text-[13px] font-medium text-fg-secondary transition-colors hover:bg-fill-1";

  return (
    <div className="flex gap-2">
      {formats.includes("csv") && (
        <button type="button" className={btn} onClick={() => run("CSV")}>
          <Download className="size-3.5" /> CSV İndir
        </button>
      )}
      {formats.includes("excel") && (
        <button type="button" className={btn} onClick={() => run("Excel")}>
          <FileSpreadsheet className="size-3.5" /> Excel İndir
        </button>
      )}
    </div>
  );
}

/** Tekil indirme butonu (raporlar için). */
export function DownloadButton({
  label = "Rapor İndir",
  scope = "rapor",
  icon: Icon = Download,
}: {
  label?: string;
  scope?: string;
  icon?: LucideIcon;
}) {
  const toast = useToast();
  return (
    <button
      type="button"
      onClick={() => toast.success(`${scope} indirildi (demo).`)}
      className="inline-flex items-center gap-1.5 rounded-md border border-line bg-surface px-3 py-1.5 text-[13px] font-medium text-fg-secondary transition-colors hover:bg-fill-1"
    >
      <Icon className="size-3.5" /> {label}
    </button>
  );
}
