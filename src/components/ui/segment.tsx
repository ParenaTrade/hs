"use client";

import clsx from "clsx";

export interface SegmentOption {
  value: string;
  label: string;
}

/** Durum segment butonları: Tümü | Beklemede | Onaylandı | Reddedildi */
export function Segment({
  options,
  value,
  onChange,
  label,
}: {
  options: SegmentOption[];
  value: string;
  onChange: (v: string) => void;
  label?: string;
}) {
  return (
    <div role="radiogroup" aria-label={label}>
      {label && (
        <div className="mb-1.5 text-[13px] font-medium text-fg-secondary">{label}</div>
      )}
      <div className="flex rounded-lg border border-line bg-surface-2 p-1">
        {options.map((opt) => (
          <button
            key={opt.value}
            type="button"
            role="radio"
            aria-checked={value === opt.value}
            onClick={() => onChange(opt.value)}
            className={clsx(
              "flex-1 whitespace-nowrap rounded-md px-3 py-1.5 text-[13px] font-medium transition-colors",
              value === opt.value
                ? "bg-surface text-fg shadow-xs"
                : "text-fg-muted hover:text-fg",
            )}
          >
            {opt.label}
          </button>
        ))}
      </div>
    </div>
  );
}
