"use client";

import { Download, FileSpreadsheet, type LucideIcon } from "lucide-react";
import { useToast } from "./toast";

/**
 * CSV / Excel indirme buton çifti — sayfadaki ilk tabloyu (DataTable) gerçek dosya olarak indirir.
 */

/** Sayfadaki ilk tablonun satırlarını metin olarak okur. */
function firstTableRows(): string[][] | null {
  const table = document.querySelector("table");
  if (!table) return null;
  const rows = Array.from(table.querySelectorAll("tr"))
    .map((tr) =>
      Array.from(tr.querySelectorAll("th,td")).map((c) =>
        (c.textContent ?? "").replace(/\s+/g, " ").trim(),
      ),
    )
    .filter((r) => r.length > 0);
  return rows.length > 0 ? rows : null;
}

function saveFile(name: string, content: string, mime: string) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

/** Görünür tabloyu CSV veya Excel (.xls) olarak indirir. Başarıda true döner. */
export function exportScope(scope: string, format: "csv" | "excel"): boolean {
  const rows = firstTableRows();
  if (!rows) return false;

  const stamp = new Date().toISOString().slice(0, 10);
  const safe = scope.replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-+|-+$/g, "") || "liste";

  if (format === "csv") {
    const csv =
      "\uFEFF" +
      rows
        .map((r) => r.map((v) => `"${v.replace(/"/g, '""')}"`).join(";"))
        .join("\r\n");
    saveFile(`${safe}-${stamp}.csv`, csv, "text/csv;charset=utf-8");
    return true;
  }

  const esc = (v: string) => v.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  const html =
    '<html xmlns:x="urn:schemas-microsoft-com:office:excel"><head><meta charset="utf-8"></head>' +
    `<body><table border="1">${rows
      .map((r) => `<tr>${r.map((v) => `<td>${esc(v)}</td>`).join("")}</tr>`)
      .join("")}</table></body></html>`;
  saveFile(`${safe}-${stamp}.xls`, html, "application/vnd.ms-excel");
  return true;
}

export function ExportActions({
  scope = "liste",
  formats = ["csv", "excel"],
}: {
  /** Dışa aktarılacak kapsam (ör. "işlem defteri") — dosya adını da belirler. */
  scope?: string;
  formats?: Array<"csv" | "excel">;
}) {
  const toast = useToast();

  const run = (label: string, format: "csv" | "excel") => {
    if (exportScope(scope, format)) {
      toast.success(`${scope} ${label} olarak indirildi.`);
    } else {
      toast.error("İndirilecek tablo bulunamadı.");
    }
  };

  const btn =
    "inline-flex items-center gap-1.5 rounded-md border border-line bg-surface px-3 py-1.5 text-[13px] font-medium text-fg-secondary transition-colors hover:bg-fill-1";

  return (
    <div className="flex gap-2">
      {formats.includes("csv") && (
        <button type="button" className={btn} onClick={() => run("CSV", "csv")}>
          <Download className="size-3.5" /> CSV İndir
        </button>
      )}
      {formats.includes("excel") && (
        <button type="button" className={btn} onClick={() => run("Excel", "excel")}>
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
      onClick={() => {
        if (exportScope(scope, "csv")) toast.success(`${scope} indirildi.`);
        else toast.error("İndirilecek tablo bulunamadı.");
      }}
      className="inline-flex items-center gap-1.5 rounded-md border border-line bg-surface px-3 py-1.5 text-[13px] font-medium text-fg-secondary transition-colors hover:bg-fill-1"
    >
      <Icon className="size-3.5" /> {label}
    </button>
  );
}
