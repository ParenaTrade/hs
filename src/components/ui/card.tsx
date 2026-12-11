import clsx from "clsx";
import type { ReactNode } from "react";

/** Beyaz yüzeyli kart — tüm sayfalarda tekrarlayan kap */
export function Card({
  children,
  className,
  padded = true,
}: {
  children: ReactNode;
  className?: string;
  padded?: boolean;
}) {
  return (
    <section
      className={clsx(
        "rounded-xl border border-line bg-surface shadow-card",
        padded && "p-4 sm:p-5",
        className,
      )}
    >
      {children}
    </section>
  );
}

/** Kart başlığı: H2 + açıklama (opsiyonel) + sağ aksiyon */
export function CardHeader({
  title,
  description,
  action,
  className,
}: {
  title: ReactNode;
  description?: ReactNode;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div className={clsx("mb-4 flex items-start justify-between gap-3", className)}>
      <div className="min-w-0">
        <h2 className="text-[15px] font-semibold tracking-tight text-fg">{title}</h2>
        {description && (
          <p className="mt-0.5 text-[13px] text-fg-muted">{description}</p>
        )}
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}

/** KPI / metrik kutusu */
export function Stat({
  label,
  value,
  delta,
  sub,
  className,
}: {
  label: string;
  value: ReactNode;
  delta?: ReactNode;
  sub?: string;
  className?: string;
}) {
  const deltaTone =
    typeof delta === "string" && delta.startsWith("-")
      ? "text-danger"
      : typeof delta === "string" && delta.startsWith("+")
        ? "text-success"
        : "text-fg-muted";
  return (
    <div
      className={clsx(
        "rounded-xl border border-line bg-surface p-4 shadow-card",
        className,
      )}
    >
      <div className="text-[13px] text-fg-muted">{label}</div>
      <div className="mt-1.5 flex items-baseline gap-2">
        <span className="text-xl font-semibold tracking-tight text-fg">{value}</span>
        {delta && <span className={clsx("text-[12.5px] font-medium", deltaTone)}>{delta}</span>}
      </div>
      {sub && <div className="mt-0.5 text-[12px] text-fg-faint">{sub}</div>}
    </div>
  );
}
