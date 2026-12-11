import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

/**
 * Sayfa başlığı: kare ikon + H1 + adet rozeti + açıklama.
 * Orijinal paneldeki "🎁 Bonuslar [11 promosyon]" deseni.
 */
export function PageHeader({
  icon: Icon,
  title,
  count,
  countLabel = "kayıt",
  description,
  action,
}: {
  icon: LucideIcon;
  title: string;
  count?: number | string | null;
  countLabel?: string;
  description?: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div className="flex items-start gap-3.5">
        <span className="flex size-11 shrink-0 items-center justify-center rounded-xl border border-line bg-surface shadow-card">
          <Icon className="size-5 text-fg-secondary" strokeWidth={1.8} />
        </span>
        <div className="min-w-0 pt-0.5">
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-xl font-semibold tracking-tight text-fg sm:text-[22px]">
              {title}
            </h1>
            {count !== undefined && count !== null && (
              <span className="rounded-full bg-fill-2 px-2.5 py-0.5 text-[12.5px] font-medium text-fg-muted">
                {typeof count === "number" ? count.toLocaleString("tr-TR") + " " + countLabel : count}
              </span>
            )}
          </div>
          {description && (
            <p className="mt-1 max-w-2xl text-sm text-fg-muted">{description}</p>
          )}
        </div>
      </div>
      {action && <div className="shrink-0 pt-1">{action}</div>}
    </div>
  );
}
