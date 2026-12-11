"use client";

import type { ReactNode } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";

export interface Column<T> {
  key: string;
  header: string;
  render: (row: T) => ReactNode;
  className?: string;
  align?: "left" | "right";
}

/**
 * Veri tablosu: başlık + satırlar + boş durum + sayfalama.
 * Orijinal paneldeki beyaz yüzeyli kart tablo deseni.
 */
export function DataTable<T>({
  columns,
  rows,
  rowKey,
  emptyTitle,
  emptyHint,
  emptyColSpan,
  footer,
  pagination,
  onRowClick,
}: {
  columns: Column<T>[];
  rows: T[];
  rowKey: (row: T) => string;
  emptyTitle: string;
  emptyHint?: string;
  emptyColSpan?: number;
  footer?: ReactNode;
  pagination?: {
    page: number;
    pageSize: number;
    total: number;
    onPageChange: (p: number) => void;
    onPageSizeChange?: (n: number) => void;
  };
  onRowClick?: (row: T) => void;
}) {
  return (
    <section className="overflow-hidden rounded-xl border border-line bg-surface shadow-card">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[720px] text-sm">
          <thead>
            <tr className="border-b border-line text-left text-[12.5px] text-fg-muted">
              {columns.map((c) => (
                <th
                  key={c.key}
                  className={`px-4 py-3 font-medium ${
                    c.align === "right" ? "text-right" : ""
                  } ${c.className ?? ""}`}
                >
                  {c.header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {rows.length === 0 ? (
              <tr>
                <td colSpan={emptyColSpan ?? columns.length} className="px-4 py-14 text-center">
                  <div className="text-sm font-medium text-fg-secondary">{emptyTitle}</div>
                  {emptyHint && (
                    <div className="mx-auto mt-1 max-w-md text-[13px] text-fg-muted">
                      {emptyHint}
                    </div>
                  )}
                </td>
              </tr>
            ) : (
              rows.map((row) => (
                <tr
                  key={rowKey(row)}
                  onClick={onRowClick ? () => onRowClick(row) : undefined}
                  className={`transition-colors hover:bg-fill-1 ${
                    onRowClick ? "cursor-pointer" : ""
                  }`}
                >
                  {columns.map((c) => (
                    <td
                      key={c.key}
                      className={`px-4 py-3 text-fg-secondary ${
                        c.align === "right" ? "text-right" : ""
                      } ${c.className ?? ""}`}
                    >
                      {c.render(row)}
                    </td>
                  ))}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {footer}

      {pagination && pagination.total > 0 && (
        <Pagination {...pagination} />
      )}
    </section>
  );
}

function Pagination({
  page,
  pageSize,
  total,
  onPageChange,
  onPageSizeChange,
}: {
  page: number;
  pageSize: number;
  total: number;
  onPageChange: (p: number) => void;
  onPageSizeChange?: (n: number) => void;
}) {
  const pages = Math.max(1, Math.ceil(total / pageSize));
  const from = total === 0 ? 0 : (page - 1) * pageSize + 1;
  const to = Math.min(total, page * pageSize);

  const nums = pageNumbers(page, pages);

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line px-4 py-3">
      <div className="flex items-center gap-2 text-[13px] text-fg-muted">
        {from.toLocaleString("tr-TR")}–{to.toLocaleString("tr-TR")} /{" "}
        {total.toLocaleString("tr-TR")}
        {onPageSizeChange && (
          <>
            <span className="mx-1">·</span>
            <select
              aria-label="Satır sayısı"
              value={pageSize}
              onChange={(e) => onPageSizeChange(Number(e.target.value))}
              className="h-8 rounded-md border border-line bg-surface px-2 text-[13px] text-fg-secondary outline-none focus:border-primary"
            >
              {[20, 50, 100].map((n) => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
            </select>
          </>
        )}
      </div>

      <div className="flex items-center gap-1">
        <PageBtn disabled={page <= 1} onClick={() => onPageChange(page - 1)} aria-label="Önceki">
          <ChevronLeft className="size-4" />
        </PageBtn>
        {nums.map((n, i) =>
          n === "…" ? (
            <span key={`e${i}`} className="px-1.5 text-fg-faint">
              …
            </span>
          ) : (
            <PageBtn
              key={n}
              active={n === page}
              onClick={() => onPageChange(n as number)}
            >
              {n}
            </PageBtn>
          ),
        )}
        <PageBtn disabled={page >= pages} onClick={() => onPageChange(page + 1)} aria-label="Sonraki">
          <ChevronRight className="size-4" />
        </PageBtn>
      </div>
    </div>
  );
}

function PageBtn({
  children,
  active,
  disabled,
  onClick,
  ...rest
}: {
  children: ReactNode;
  active?: boolean;
  disabled?: boolean;
  onClick: () => void;
  "aria-label"?: string;
}) {
  return (
    <button
      {...rest}
      disabled={disabled}
      onClick={onClick}
      className={`flex h-8 min-w-8 items-center justify-center rounded-md px-2 text-[13px] font-medium transition-colors ${
        active
          ? "bg-primary text-primary-fg"
          : disabled
            ? "text-fg-faint"
            : "text-fg-muted hover:bg-fill-2"
      }`}
    >
      {children}
    </button>
  );
}

function pageNumbers(page: number, pages: number): (number | "…")[] {
  if (pages <= 7) return Array.from({ length: pages }, (_, i) => i + 1);
  const out: (number | "…")[] = [1];
  const start = Math.max(2, page - 1);
  const end = Math.min(pages - 1, page + 1);
  if (start > 2) out.push("…");
  for (let i = start; i <= end; i++) out.push(i);
  if (end < pages - 1) out.push("…");
  out.push(pages);
  return out;
}
