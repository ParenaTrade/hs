"use client";

import { useState } from "react";
import { ListChecks, Plus, RotateCcw, Trash2, Pencil } from "lucide-react";
import { PageHeader } from "@/components/ui/page-header";
import { Badge } from "@/components/ui/badge";
import { FormModal, validateFields, type FieldDef } from "@/components/ui/form-modal";
import { ConfirmDialog } from "@/components/ui/modal";
import { useToast } from "@/components/ui/toast";
import {
  ALL_PERMISSIONS,
  type PermissionTemplate as Template,
} from "@/lib/data/permission-templates";

const TEMPLATE_FIELDS: FieldDef[] = [
  {
    name: "name",
    label: "Şablon adı",
    required: true,
    placeholder: "ör. Gece Vardiyası",
    validate: (v) => (v.length >= 3 ? null : "Şablon adı en az 3 karakter olmalıdır."),
  },
  {
    name: "permissions",
    label: "Yetkiler",
    type: "textarea",
    required: true,
    hint: "Her yetkiyi virgülle ayırın.",
    validate: (v) =>
      v.split(",").map((p) => p.trim()).filter(Boolean).length > 0
        ? null
        : "En az bir yetki girin.",
  },
];

/** Backend'e şablon işlemi gönderir; başarıda true. */
async function callTemplates(payload: Record<string, unknown>): Promise<{ ok: boolean; error?: string; row?: Template }> {
  try {
    const res = await fetch("/api/admin/permission-templates", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    return { ok: res.ok && Boolean(data.ok), error: data.error, row: data.row };
  } catch (e) {
    return { ok: false, error: (e as Error).message };
  }
}

export function PermissionTemplatesView({
  initial,
  isDemo,
}: {
  initial: Template[];
  isDemo: boolean;
}) {
  const toast = useToast();
  const [templates, setTemplates] = useState<Template[]>(initial);
  const [busy, setBusy] = useState(false);

  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Template | null>(null);
  const [form, setForm] = useState<Record<string, string>>({ name: "", permissions: "" });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [pendingDelete, setPendingDelete] = useState<Template | null>(null);

  const openForm = (row?: Template) => {
    setErrors({});
    if (row) {
      setEditing(row);
      setForm({ name: row.name, permissions: row.permissions.join(", ") });
    } else {
      setEditing(null);
      setForm({ name: "", permissions: "" });
    }
    setOpen(true);
  };

  const submit = async () => {
    const errs = validateFields(TEMPLATE_FIELDS, form);
    setErrors(errs);
    if (Object.keys(errs).length > 0) return;

    const permissions = form.permissions.split(",").map((p) => p.trim()).filter(Boolean);
    setBusy(true);
    try {
      const res = await callTemplates({
        action: "upsert",
        id: editing?.id,
        name: form.name,
        permissions,
      });
      if (!res.ok) {
        toast.error(res.error ?? "Şablon kaydedilemedi.");
        return;
      }

      if (editing) {
        setTemplates((prev) =>
          prev.map((t) => (t.id === editing.id ? { ...t, name: form.name, permissions } : t)),
        );
        toast.success(`“${form.name}” şablonu güncellendi.`);
      } else if (res.row) {
        setTemplates((prev) => [...prev, { ...res.row!, permissions }]);
        toast.success(`“${form.name}” şablonu oluşturuldu.`);
      } else {
        // DB kimlik döndürmediyse listeyi tazele.
        toast.success(`“${form.name}” şablonu oluşturuldu.`);
        window.setTimeout(() => window.location.reload(), 600);
      }
      setOpen(false);
      setEditing(null);
    } finally {
      setBusy(false);
    }
  };

  /** Bir şablonun yetkilerini kalıcı olarak günceller. */
  const persistPerms = async (t: Template, permissions: string[], okMsg: string) => {
    setBusy(true);
    try {
      const res = await callTemplates({ action: "upsert", id: t.id, name: t.name, permissions });
      if (!res.ok) {
        toast.error(res.error ?? "Yetkiler kaydedilemedi.");
        return;
      }
      setTemplates((prev) => prev.map((x) => (x.id === t.id ? { ...x, permissions } : x)));
      toast.success(okMsg);
    } finally {
      setBusy(false);
    }
  };

  const confirmDelete = async () => {
    if (!pendingDelete) return;
    setBusy(true);
    try {
      const res = await callTemplates({ action: "delete", id: pendingDelete.id });
      if (!res.ok) {
        toast.error(res.error ?? "Şablon silinemedi.");
        return;
      }
      setTemplates((prev) => prev.filter((t) => t.id !== pendingDelete.id));
      toast.success(`“${pendingDelete.name}” şablonu silindi.`);
      setPendingDelete(null);
    } finally {
      setBusy(false);
    }
  };

  const resetDefaults = async () => {
    setBusy(true);
    try {
      const res = await callTemplates({ action: "reset" });
      if (!res.ok) {
        toast.error(res.error ?? "Varsayılan şablonlar yüklenemedi.");
        return;
      }
      toast.success("Varsayılan şablonlar yüklendi.");
      window.setTimeout(() => window.location.reload(), 600);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      <PageHeader
        icon={ListChecks}
        title="Yetki Şablonları"
        count={templates.length}
        countLabel="şablon"
        description="Operatör rolleri için hazır yetki setleri — şablonları özelleştirin."
        action={
          <div className="flex gap-2">
            <button
              type="button"
              disabled={busy}
              onClick={() => void resetDefaults()}
              className="inline-flex items-center gap-1.5 rounded-md border border-line bg-surface px-3 py-1.5 text-[13px] font-medium text-fg-secondary transition-colors hover:bg-fill-1 disabled:opacity-60"
            >
              <RotateCcw className="size-3.5" /> Varsayılanları Yükle
            </button>
            <button
              type="button"
              onClick={() => openForm()}
              className="inline-flex items-center gap-1.5 rounded-md bg-primary px-3 py-1.5 text-[13px] font-medium text-primary-fg transition-colors hover:bg-primary-hover"
            >
              <Plus className="size-3.5" /> Yeni Şablon
            </button>
          </div>
        }
      />

      {isDemo && (
        <div className="rounded-lg border border-warning bg-warning-soft px-4 py-2.5 text-[13px] text-fg-secondary">
          Veritabanı bağlantısı kurulamadı — şablonlar demo modunda, değişiklikler kalıcı değil.
        </div>
      )}

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {templates.map((t) => (
          <section key={t.id} className="flex flex-col rounded-xl border border-line bg-surface p-4 shadow-card">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-[15px] font-semibold text-fg">{t.name}</h2>
              <Badge tone="primary">{t.permissions.length} yetki</Badge>
            </div>
            <div className="mb-3 flex max-h-44 flex-wrap gap-1.5 overflow-y-auto">
              {t.permissions.length === 0 && (
                <span className="text-[12.5px] text-fg-faint">Henüz yetki seçilmedi.</span>
              )}
              {t.permissions.map((p) => (
                <span
                  key={p}
                  className="rounded-md bg-fill-1 px-2 py-1 text-[12px] text-fg-secondary"
                >
                  {p}
                </span>
              ))}
            </div>
            <div className="mt-auto flex items-center gap-2 border-t border-line pt-3">
              <button
                type="button"
                disabled={busy}
                onClick={() => void persistPerms(t, ALL_PERMISSIONS, `“${t.name}” için tüm yetkiler seçildi.`)}
                className="flex-1 rounded-md bg-fill-1 px-3 py-1.5 text-[12.5px] font-medium text-fg-secondary transition-colors hover:bg-fill-2 disabled:opacity-60"
              >
                Tümünü seç
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => void persistPerms(t, [], `“${t.name}” yetkileri temizlendi.`)}
                className="flex-1 rounded-md bg-fill-1 px-3 py-1.5 text-[12.5px] font-medium text-fg-secondary transition-colors hover:bg-fill-2 disabled:opacity-60"
              >
                Temizle
              </button>
              <button
                type="button"
                onClick={() => openForm(t)}
                aria-label={`${t.name} düzenle`}
                className="rounded-md p-1.5 text-fg-faint transition-colors hover:bg-fill-2 hover:text-fg-secondary"
              >
                <Pencil className="size-4" />
              </button>
              <button
                type="button"
                aria-label={`${t.name} şablonunu sil`}
                onClick={() => setPendingDelete(t)}
                className="rounded-md p-1.5 text-fg-faint transition-colors hover:bg-danger-soft hover:text-danger"
              >
                <Trash2 className="size-4" />
              </button>
            </div>
          </section>
        ))}
      </div>

      <FormModal
        open={open}
        title={editing ? "Şablonu Düzenle" : "Yeni Yetki Şablonu"}
        description={
          editing
            ? `“${editing.name}” şablonunun adını ve yetkilerini güncelleyin.`
            : "Operatör rollerine uygulanacak yeni bir yetki seti oluşturun."
        }
        fields={TEMPLATE_FIELDS}
        values={form}
        errors={errors}
        onChange={(name, value) => {
          setForm((prev) => ({ ...prev, [name]: value }));
          setErrors((prev) => {
            if (!prev[name]) return prev;
            const next = { ...prev };
            delete next[name];
            return next;
          });
        }}
        onClose={() => {
          setOpen(false);
          setEditing(null);
        }}
        onSubmit={() => void submit()}
        submitLabel={editing ? "Kaydet" : "Şablon Oluştur"}
      />

      <ConfirmDialog
        open={pendingDelete !== null}
        title="Şablonu Sil"
        message={
          pendingDelete ? (
            <>
              <b>{pendingDelete.name}</b> şablonu silinecek. Bu şablonu kullanan operatörlerin yetkileri
              etkilenmez. Bu işlem geri alınamaz.
            </>
          ) : null
        }
        confirmLabel="Sil"
        onConfirm={() => void confirmDelete()}
        onCancel={() => setPendingDelete(null)}
      />
    </div>
  );
}
