"use client";

import type { ReactNode } from "react";
import { Modal, ModalActions } from "./modal";

export interface FieldDef {
  name: string;
  label: string;
  type?: "text" | "number" | "select" | "textarea" | "password" | "email" | "date";
  placeholder?: string;
  required?: boolean;
  hint?: string;
  options?: Array<{ value: string; label: string }>;
  min?: number;
  max?: number;
  /** Özel doğrulama — hata mesajı döndürür, geçerse null. */
  validate?: (value: string) => string | null;
}

export type FormValues = Record<string, string>;

/** Alan bazlı zorunluluk / biçim doğrulaması. */
export function validateFields(
  fields: FieldDef[],
  values: FormValues,
): Record<string, string> {
  const errors: Record<string, string> = {};
  for (const f of fields) {
    const v = (values[f.name] ?? "").trim();
    if (f.required && !v) {
      errors[f.name] = `${f.label} zorunludur.`;
      continue;
    }
    if (!v) continue;
    if (f.type === "number") {
      const n = Number(v);
      if (Number.isNaN(n)) {
        errors[f.name] = `${f.label} sayısal olmalıdır.`;
        continue;
      }
      if (f.min !== undefined && n < f.min) {
        errors[f.name] = `${f.label} en az ${f.min} olmalıdır.`;
        continue;
      }
      if (f.max !== undefined && n > f.max) {
        errors[f.name] = `${f.label} en fazla ${f.max} olmalıdır.`;
        continue;
      }
    }
    if (f.type === "email" && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) {
      errors[f.name] = "Geçerli bir e-posta adresi girin.";
      continue;
    }
    if (f.validate) {
      const msg = f.validate(v);
      if (msg) errors[f.name] = msg;
    }
  }
  return errors;
}

/**
 * Tanımla / Düzenle form penceresi — alanlar + doğrulama + gönderme.
 * Sayfalar alan listesini verir; hatalar alan altında gösterilir.
 */
export function FormModal({
  open,
  title,
  description,
  fields,
  values,
  errors,
  onChange,
  onClose,
  onSubmit,
  submitLabel = "Kaydet",
  loading,
  extra,
}: {
  open: boolean;
  title: string;
  description?: string;
  fields: FieldDef[];
  values: FormValues;
  errors: Record<string, string>;
  onChange: (name: string, value: string) => void;
  onClose: () => void;
  onSubmit: () => void;
  submitLabel?: string;
  loading?: boolean;
  extra?: ReactNode;
}) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={title}
      description={description}
      footer={
        <ModalActions
          formId="form-modal-submit"
          onClose={onClose}
          submitLabel={submitLabel}
          loading={loading}
        />
      }
    >
      <form
        id="form-modal-submit"
        onSubmit={(e) => {
          e.preventDefault();
          onSubmit();
        }}
        className="space-y-4"
      >
        <div className="grid gap-4 sm:grid-cols-2">
          {fields.map((f) => {
            const err = errors[f.name];
            const value = values[f.name] ?? "";
            return (
              <div key={f.name} className={f.type === "textarea" ? "sm:col-span-2" : undefined}>
                <label
                  htmlFor={`fm-${f.name}`}
                  className="mb-1.5 block text-[13px] font-medium text-fg-secondary"
                >
                  {f.label}
                  {f.required && <span className="ml-0.5 text-danger">*</span>}
                </label>
                {f.type === "select" ? (
                  <select
                    id={`fm-${f.name}`}
                    value={value}
                    onChange={(e) => onChange(f.name, e.target.value)}
                    className={inputCls(err)}
                  >
                    <option value="">Seçiniz…</option>
                    {f.options?.map((o) => (
                      <option key={o.value} value={o.value}>
                        {o.label}
                      </option>
                    ))}
                  </select>
                ) : f.type === "textarea" ? (
                  <textarea
                    id={`fm-${f.name}`}
                    rows={3}
                    value={value}
                    placeholder={f.placeholder}
                    onChange={(e) => onChange(f.name, e.target.value)}
                    className={inputCls(err) + " h-auto py-2"}
                  />
                ) : (
                  <input
                    id={`fm-${f.name}`}
                    type={f.type === "number" ? "number" : f.type ?? "text"}
                    value={value}
                    placeholder={f.placeholder}
                    onChange={(e) => onChange(f.name, e.target.value)}
                    className={inputCls(err)}
                  />
                )}
                {err ? (
                  <p className="mt-1 text-[12px] text-danger" role="alert">
                    {err}
                  </p>
                ) : f.hint ? (
                  <p className="mt-1 text-[12px] text-fg-faint">{f.hint}</p>
                ) : null}
              </div>
            );
          })}
        </div>
        {extra}
      </form>
    </Modal>
  );
}

function inputCls(err?: string) {
  return (
    "h-10 w-full rounded-lg border bg-surface px-3 text-sm text-fg outline-none transition-colors " +
    "placeholder:text-fg-faint focus:ring-2 " +
    (err
      ? "border-danger focus:border-danger focus:ring-danger/25"
      : "border-line focus:border-primary focus:ring-primary-ring")
  );
}

/** Detay penceresi için tanım/çift satır alanı. */
export function DetailRows({ rows }: { rows: Array<[string, ReactNode]> }) {
  return (
    <dl className="divide-y divide-line overflow-hidden rounded-lg border border-line">
      {rows.map(([k, v]) => (
        <div key={k} className="flex items-start justify-between gap-4 px-4 py-2.5">
          <dt className="text-[13px] text-fg-muted">{k}</dt>
          <dd className="text-right text-[13.5px] font-medium text-fg">{v}</dd>
        </div>
      ))}
    </dl>
  );
}
