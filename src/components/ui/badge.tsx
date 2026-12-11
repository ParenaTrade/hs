import clsx from "clsx";
import type { ReactNode } from "react";

/** Durum rozeti — orijinal paneldeki soft renkli pill'ler */
const TONES = {
  success: "bg-success-soft text-success",
  warning: "bg-warning-soft text-warning",
  danger: "bg-danger-soft text-danger",
  info: "bg-info-soft text-info",
  neutral: "bg-fill-2 text-fg-muted",
  primary: "bg-primary-soft text-primary",
} as const;

export type BadgeTone = keyof typeof TONES;

export function Badge({
  children,
  tone = "neutral",
  className,
}: {
  children: ReactNode;
  tone?: BadgeTone;
  className?: string;
}) {
  return (
    <span
      className={clsx(
        "inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2 py-0.5 text-[12px] font-medium",
        TONES[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}

/**_txn / bet durumu -> rozet tonu */
export const STATUS_TONES: Record<string, BadgeTone> = {
  // txn
  pending: "warning",
  approved: "success",
  rejected: "danger",
  // bet
  won: "success",
  lost: "danger",
  cashout: "info",
  cancelled: "neutral",
  // member
  active: "success",
  suspended: "warning",
  deleted: "neutral",
  // kyc
  verified: "success",
  unverified: "neutral",
  // referral
  requested: "warning",
  paid: "success",
  reset: "neutral",
};

/** Türkçe durum etiketi */
export const STATUS_LABELS: Record<string, string> = {
  pending: "Beklemede",
  approved: "Onaylandı",
  rejected: "Reddedildi",
  won: "Kazandı",
  lost: "Kaybetti",
  cashout: "Cash Out",
  cancelled: "İptal",
  active: "Aktif",
  suspended: "Askıda",
  deleted: "Silindi",
  verified: "Doğrulanmış",
  unverified: "Doğrulanmadı",
  requested: "Talep Edildi",
  paid: "Ödendi",
  reset: "Sıfırlandı",
};

export function StatusBadge({ status }: { status: string }) {
  return <Badge tone={STATUS_TONES[status] ?? "neutral"}>{STATUS_LABELS[status] ?? status}</Badge>;
}
