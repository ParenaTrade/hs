"use client";

import { useState } from "react";
import { ListChecks, Plus, RotateCcw, Trash2, Pencil } from "lucide-react";
import { PageHeader } from "@/components/ui/page-header";
import { Badge } from "@/components/ui/badge";
import { FormModal, validateFields, type FieldDef } from "@/components/ui/form-modal";
import { ConfirmDialog } from "@/components/ui/modal";
import { useToast } from "@/components/ui/toast";

interface Template {
  id: string;
  name: string;
  permissions: string[];
}

const ALL_PERMISSIONS = [
  "Üye görüntüle", "Üye düzenle", "Üye banla", "Yatırım onayla", "Çekim onayla",
  "Bakiye düzelt", "Bonus tanımla", "Bonus iptal et", "KYC onayla", "KYC reddet",
  "Destek yanıtla", "Risk uyarısı kapat", "Çoklu hesap karar ver", "Rapor indir",
  "Oyun yönet", "Sağlayıcı yönet", "Kategori yönet", "Site içeriği düzenle",
  "Operatör yönet", "Yetki şablonu düzenle", "Aktivite logları gör", "Ayarları düzenle",
  "Telegram bot yönet", "SMTP ayarları", "SMS ayarları", "Doğrulama ayarları",
];

const DEFAULT_TEMPLATES: Template[] = [
  { id: "fin", name: "Finans", permissions: ALL_PERMISSIONS.slice(0, 13) },
  {
    id: "support",
    name: "Canlı Destek",
    permissions: ["Üye görüntüle", "Destek yanıtla", "KYC onayla", "KYC reddet", "Aktivite logları gör"],
  },
  { id: "ops", name: "Operasyon", permissions: ALL_PERMISSIONS.slice(4, 20) },
  { id: "full", name: "Full Yetki", permissions: ALL_PERMISSIONS.slice(0, 22) },
  { id: "super", name: "Süper Admin", permissions: ALL_PERMISSIONS },
];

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

export function PermissionTemplatesView() {
  const toast = useToast();
  const [templates, setTemplates] = useState<Template[]>(DEFAULT_TEMPLATES);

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

  const submit = () => {
    const errs = validateFields(TEMPLATE_FIELDS, form);
    setErrors(errs);
    if (Object.keys(errs).length > 0) return;

    const permissions = form.permissions.split(",").map((p) => p.trim()).filter(Boolean);

    if (editing) {
      setTemplates((prev) =>
        prev.map((t) => (t.id === editing.id ? { ...t, name: form.name, permissions } : t)),
      );
      toast.success(`“${form.name}” şablonu güncellendi.`);
    } else {
      setTemplates((prev) => [...prev, { id: `tpl-${Date.now()}`, name: form.name, permissions }]);
      toast.success(`“${form.name}” şablonu oluşturuldu.`);
    }
    setOpen(false);
    setEditing(null);
  };

  const setPerms = (id: string, permissions: string[]) =>
    setTemplates((prev) => prev.map((t) => (t.id === id ? { ...t, permissions } : t)));

  const confirmDelete = () => {
    if (!pendingDelete) return;
    setTemplates((prev) => prev.filter((t) => t.id !== pendingDelete.id));
    toast.success(`“${pendingDelete.name}” şablonu silindi.`);
    setPendingDelete(null);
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
              onClick={() => {
                setTemplates(DEFAULT_TEMPLATES);
                toast.success("Varsayılan şablonlar yüklendi.");
              }}
              className="inline-flex items-center gap-1.5 rounded-md border border-line bg-surface px-3 py-1.5 text-[13px] font-medium text-fg-secondary transition-colors hover:bg-fill-1"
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
                onClick={() => {
                  setPerms(t.id, ALL_PERMISSIONS);
                  toast.success(`“${t.name}” için tüm yetkiler seçildi.`);
                }}
                className="flex-1 rounded-md bg-fill-1 px-3 py-1.5 text-[12.5px] font-medium text-fg-secondary transition-colors hover:bg-fill-2"
              >
                Tümünü seç
              </button>
              <button
                type="button"
                onClick={() => {
                  setPerms(t.id, []);
                  toast.info(`“${t.name}” yetkileri temizlendi.`);
                }}
                className="flex-1 rounded-md bg-fill-1 px-3 py-1.5 text-[12.5px] font-medium text-fg-secondary transition-colors hover:bg-fill-2"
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
        onSubmit={submit}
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
        onConfirm={confirmDelete}
        onCancel={() => setPendingDelete(null)}
      />
    </div>
  );
}
