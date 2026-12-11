"use client";

import { useEffect, type ReactNode } from "react";
import { X } from "lucide-react";

/**
 * Ortak modal altyapısı — Tanımla / Düzenle / Detay pencereleri.
 * ESC ile kapanır, arka plana tıklayınca kapanır.
 */
export function Modal({
  open,
  onClose,
  title,
  description,
  children,
  footer,
  width = "max-w-lg",
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  children: ReactNode;
  footer?: ReactNode;
  width?: string;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto p-4 sm:p-6">
      <div
        aria-hidden
        className="fixed inset-0 bg-black/55 backdrop-blur-[2px]"
        onClick={onClose}
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={`relative my-8 w-full ${width} rounded-xl border border-line bg-surface shadow-2xl`}
      >
        <div className="flex items-start justify-between gap-4 border-b border-line px-5 py-4">
          <div>
            <h2 className="text-[15px] font-semibold text-fg">{title}</h2>
            {description && <p className="mt-0.5 text-[13px] text-fg-muted">{description}</p>}
          </div>
          <button
            type="button"
            aria-label="Kapat"
            onClick={onClose}
            className="-mr-1 rounded-md p-1.5 text-fg-faint transition-colors hover:bg-fill-1 hover:text-fg"
          >
            <X className="size-4" />
          </button>
        </div>
        <div className="px-5 py-4">{children}</div>
        {footer && (
          <div className="flex items-center justify-end gap-2 border-t border-line px-5 py-3.5">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
}

/** Silme / onay diyaloğu — geri alınamaz işlemler için. */
export function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel = "Sil",
  danger = true,
  loading,
  onConfirm,
  onCancel,
}: {
  open: boolean;
  title: string;
  message: ReactNode;
  confirmLabel?: string;
  danger?: boolean;
  loading?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  return (
    <Modal
      open={open}
      onClose={onCancel}
      title={title}
      footer={
        <>
          <button
            type="button"
            onClick={onCancel}
            className="h-10 rounded-lg border border-line px-4 text-sm font-medium text-fg-secondary transition-colors hover:bg-fill-1"
          >
            Vazgeç
          </button>
          <button
            type="button"
            disabled={loading}
            onClick={onConfirm}
            className={`h-10 rounded-lg px-4 text-sm font-semibold text-white transition-colors disabled:opacity-60 ${
              danger ? "bg-danger hover:bg-danger/90" : "bg-primary hover:bg-primary-hover"
            }`}
          >
            {loading ? "Lütfen bekleyin…" : confirmLabel}
          </button>
        </>
      }
    >
      <p className="text-[13.5px] leading-relaxed text-fg-secondary">{message}</p>
    </Modal>
  );
}

/** Modal altı butonları için standart çift. */
export function ModalActions({
  onClose,
  submitLabel = "Kaydet",
  loading,
  disabled,
  formId,
}: {
  onClose: () => void;
  submitLabel?: string;
  loading?: boolean;
  disabled?: boolean;
  /** Submit butonunun bağlanacağı form kimliği (form dışı butonlar için). */
  formId?: string;
}) {
  return (
    <>
      <button
        type="button"
        onClick={onClose}
        className="h-10 rounded-lg border border-line px-4 text-sm font-medium text-fg-secondary transition-colors hover:bg-fill-1"
      >
        Vazgeç
      </button>
      <button
        type="submit"
        form={formId}
        disabled={loading || disabled}
        className="h-10 rounded-lg bg-primary px-5 text-sm font-semibold text-primary-fg transition-colors hover:bg-primary-hover disabled:opacity-60"
      >
        {loading ? "Kaydediliyor…" : submitLabel}
      </button>
    </>
  );
}
