"use client";

import { useState, type ReactNode } from "react";
import { Save, CheckCircle2, XCircle } from "lucide-react";
import { useToast } from "@/components/ui/toast";

/**
 * Ayar sayfası blokları — telegram-bot / mail / sms / verification / security
 * gibi form ağırlıklı sayfalarda tekrar eden yapıları ortaklaştırır.
 */

const inputCls =
  "h-10 w-full rounded-lg border border-line bg-surface px-3 text-sm text-fg outline-none transition-colors placeholder:text-fg-faint focus:border-primary focus:ring-2 focus:ring-primary-ring";

/** Ayar kartı: başlık + açıklama + alanlar */
export function SettingsCard({
  title,
  description,
  children,
  action,
}: {
  title: string;
  description?: string;
  children: ReactNode;
  action?: ReactNode;
}) {
  return (
    <section className="rounded-xl border border-line bg-surface p-5 shadow-card">
      <div className="mb-4 flex items-start justify-between gap-4">
        <div>
          <h2 className="text-[15px] font-semibold text-fg">{title}</h2>
          {description && <p className="mt-0.5 text-[13px] text-fg-muted">{description}</p>}
        </div>
        {action && <div className="shrink-0">{action}</div>}
      </div>
      <div className="space-y-4">{children}</div>
    </section>
  );
}

/** Tek satır alan: label + kontrol + isteğe bağlı ipucu */
export function Field({
  label,
  hint,
  children,
  className,
}: {
  label: string;
  hint?: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={className}>
      <div className="mb-1.5 text-[13px] font-medium text-fg-secondary">{label}</div>
      {children}
      {hint && <div className="mt-1 text-[12px] text-fg-faint">{hint}</div>}
    </div>
  );
}

/** İki sütunlu alan dizisi */
export function Grid2({ children }: { children: ReactNode }) {
  return <div className="grid gap-4 sm:grid-cols-2">{children}</div>;
}

export function TextInput({
  value,
  onChange,
  placeholder,
  type = "text",
  mono,
}: {
  value: string;
  onChange?: (v: string) => void;
  placeholder?: string;
  type?: string;
  mono?: boolean;
}) {
  return (
    <input
      type={type}
      value={value}
      placeholder={placeholder}
      readOnly={!onChange}
      onChange={onChange ? (e) => onChange(e.target.value) : undefined}
      className={inputCls + (mono ? " font-mono text-[13px]" : "")}
    />
  );
}

export function TextArea({
  value,
  onChange,
  placeholder,
  rows = 4,
}: {
  value: string;
  onChange?: (v: string) => void;
  placeholder?: string;
  rows?: number;
}) {
  return (
    <textarea
      value={value}
      rows={rows}
      placeholder={placeholder}
      readOnly={!onChange}
      onChange={onChange ? (e) => onChange(e.target.value) : undefined}
      className="w-full rounded-lg border border-line bg-surface px-3 py-2 text-sm text-fg outline-none transition-colors placeholder:text-fg-faint focus:border-primary focus:ring-2 focus:ring-primary-ring"
    />
  );
}

export function Select({
  value,
  onChange,
  options,
}: {
  value: string;
  onChange?: (v: string) => void;
  options: { value: string; label: string }[];
}) {
  return (
    <select
      value={value}
      onChange={onChange ? (e) => onChange(e.target.value) : undefined}
      className={inputCls}
    >
      {options.map((o) => (
        <option key={o.value} value={o.value}>
          {o.label}
        </option>
      ))}
    </select>
  );
}

/** Aç/kapat anahtarı — ayar satırı içinde */
export function Toggle({
  checked,
  onChange,
  label,
  hint,
}: {
  checked: boolean;
  onChange?: (v: boolean) => void;
  label: string;
  hint?: string;
}) {
  return (
    <div className="flex items-start justify-between gap-4 rounded-lg border border-line bg-sunken px-4 py-3">
      <div>
        <div className="text-[13.5px] font-medium text-fg">{label}</div>
        {hint && <div className="mt-0.5 text-[12.5px] text-fg-muted">{hint}</div>}
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label}
        onClick={onChange ? () => onChange(!checked) : undefined}
        className={`relative h-6 w-11 shrink-0 rounded-full transition-colors ${
          checked ? "bg-primary" : "bg-fill-2"
        }`}
      >
        <span
          className={`absolute top-0.5 size-5 rounded-full bg-white shadow transition-all ${
            checked ? "left-[22px]" : "left-0.5"
          }`}
        />
      </button>
    </div>
  );
}

/** Kaydet çubuğu — form altı. Panel içinde kullanılır (toast sağlayıcısı mevcut). */
export function SaveBar({
  note,
  saved,
  onSave,
}: {
  note?: string;
  saved?: boolean;
  /**
   * Ek kaydetme mantığı. Dönen değer false ise "Kaydedildi" göstergesi
   * gösterilmez (hata durumu). Boşsa demo kaydetmesi yapılır.
   */
  onSave?: () => boolean | Promise<boolean> | void;
}) {
  const toast = useToast();
  const [justSaved, setJustSaved] = useState(false);
  const [failed, setFailed] = useState(false);
  const showSaved = saved || justSaved;

  const handleSave = async () => {
    if (onSave) {
      try {
        const result = await onSave();
        if (result === false) {
          setFailed(true);
          window.setTimeout(() => setFailed(false), 3000);
          return;
        }
      } catch {
        setFailed(true);
        window.setTimeout(() => setFailed(false), 3000);
        return;
      }
    } else {
      toast.success("Ayarlar kaydedildi (demo).");
    }
    setJustSaved(true);
    window.setTimeout(() => setJustSaved(false), 3000);
  };

  return (
    <div className="flex items-center justify-between gap-4 rounded-xl border border-line bg-surface px-4 py-3 shadow-card">
      <span className="text-[13px] text-fg-muted">
        {failed ? (
          <span className="inline-flex items-center gap-1.5 text-danger">
            <XCircle className="size-4" /> Kaydedilemedi — hata mesajına bakın
          </span>
        ) : showSaved ? (
          <span className="inline-flex items-center gap-1.5 text-success">
            <CheckCircle2 className="size-4" /> Kaydedildi
          </span>
        ) : (
          note ?? "Kaydetmediğiniz değişiklikler uygulanmaz."
        )}
      </span>
      <button
        type="button"
        onClick={handleSave}
        className="inline-flex h-10 items-center gap-2 rounded-lg bg-primary px-5 text-sm font-semibold text-primary-fg transition-colors hover:bg-primary-hover"
      >
        <Save className="size-4" /> Kaydet
      </button>
    </div>
  );
}
