"use client";

import type { ReactNode } from "react";
import { Filter, Search } from "lucide-react";

/**
 * Filtre kartı: esnek alan dizisi + Filtrele butonu.
 * Her alan label + kontrol içerir; alanlar flex-wrap ile dizilir.
 * Orijinal paneldeki "Durum | Ara | Tip ... [Filtrele]" deseni.
 */
export function FilterBar({ children, onReset }: { children: ReactNode; onReset?: () => void }) {
  return (
    <section className="rounded-xl border border-line bg-surface p-4 shadow-card">
      <div className="flex flex-wrap items-end gap-x-5 gap-y-3.5">
        {children}
        <div className="ml-auto flex items-center gap-2">
          {onReset && (
            <button
              type="button"
              onClick={onReset}
              className="h-10 rounded-lg border border-line px-3.5 text-[13px] font-medium text-fg-muted transition-colors hover:bg-fill-1 hover:text-fg"
            >
              Sıfırla
            </button>
          )}
          <button
            type="submit"
            className="flex h-10 items-center gap-2 rounded-lg bg-primary px-4 text-sm font-semibold text-primary-fg transition-colors hover:bg-primary-hover"
          >
            <Filter className="size-4" />
            Filtrele
          </button>
        </div>
      </div>
    </section>
  );
}

export function FilterField({ label, children, className }: { label: string; children: ReactNode; className?: string }) {
  return (
    <div className={className}>
      <div className="mb-1.5 text-[13px] font-medium text-fg-secondary">{label}</div>
      {children}
    </div>
  );
}

const inputCls =
  "h-10 w-full rounded-lg border border-line bg-surface px-3 text-sm text-fg outline-none transition-colors placeholder:text-fg-faint focus:border-primary focus:ring-2 focus:ring-primary-ring";

export function SearchInput({
  value,
  onChange,
  placeholder,
  className,
}: {
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  className?: string;
}) {
  return (
    <div className={clsxWrap(className)}>
      <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-fg-faint" />
      <input
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className={inputCls + " pl-9"}
      />
    </div>
  );
}

export function DateInput({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return <input type="date" value={value} onChange={(e) => onChange(e.target.value)} className={inputCls} />;
}

export function NumberInput({
  value,
  onChange,
  placeholder,
  className,
}: {
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  className?: string;
}) {
  return (
    <input
      type="number"
      value={value}
      onChange={(e) => onChange(e.target.value)}
      placeholder={placeholder}
      className={clsxWrap(className)}
    />
  );
}

export function SelectInput({
  value,
  onChange,
  options,
  className,
}: {
  value: string;
  onChange: (v: string) => void;
  options: { value: string; label: string }[];
  className?: string;
}) {
  return (
    <select
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className={clsxWrap(className, inputCls)}
    >
      {options.map((o) => (
        <option key={o.value} value={o.value}>
          {o.label}
        </option>
      ))}
    </select>
  );
}

function clsxWrap(...parts: (string | undefined)[]) {
  return parts.filter(Boolean).join(" ");
}
