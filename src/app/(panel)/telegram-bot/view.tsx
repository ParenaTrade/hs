"use client";

import { useState } from "react";
import { Send, Plus, Trash2 } from "lucide-react";
import { PageHeader } from "@/components/ui/page-header";
import { Badge } from "@/components/ui/badge";
import {
  SettingsCard,
  Field,
  Grid2,
  TextInput,
  Toggle,
  SaveBar,
} from "@/components/ui/settings";
import { FormModal, validateFields, type FieldDef } from "@/components/ui/form-modal";
import { useToast } from "@/components/ui/toast";

const DEFAULT_ADMINS = [
  { id: "1", name: "Riven Admin", chatId: "-1001234567890" },
  { id: "2", name: "Finans Ekibi", chatId: "-1009876543210" },
  { id: "3", name: "Risk Uyarıları", chatId: "-1001122334455" },
];

const ADMIN_FIELDS: FieldDef[] = [
  { name: "name", label: "İsim", required: true, placeholder: "ör. Finans Ekibi" },
  {
    name: "chatId",
    label: "Chat ID",
    required: true,
    placeholder: "-1001234567890",
    hint: "Telegram grubundan alınan negatif sayı.",
    validate: (v) => (/^-?\d{6,}$/.test(v) ? null : "Geçerli bir sohbet kimliği girin."),
  },
];

interface TelegramInitial {
  enabled?: boolean;
  token?: string;
  brand?: string;
  approver?: string;
  chatId?: string;
  admins?: Array<{ id: string; name: string; chatId: string }>;
}

export function TelegramBotView({ initial }: { initial: TelegramInitial | null }) {
  const toast = useToast();
  const [enabled, setEnabled] = useState(initial?.enabled ?? true);
  const [token, setToken] = useState(initial?.token ?? "");
  const [brand, setBrand] = useState(initial?.brand ?? "Heraklesbet");
  const [approver, setApprover] = useState(initial?.approver ?? "adminriven");
  const [chatId, setChatId] = useState(initial?.chatId ?? "-1001234567890");
  const [admins, setAdmins] = useState(
    initial?.admins && initial.admins.length > 0 ? initial.admins : DEFAULT_ADMINS,
  );
  const [busy, setBusy] = useState(false);

  const [addOpen, setAddOpen] = useState(false);
  const [form, setForm] = useState<Record<string, string>>({ name: "", chatId: "" });
  const [errors, setErrors] = useState<Record<string, string>>({});

  const save = async (): Promise<boolean> => {
    setBusy(true);
    try {
      const res = await fetch("/api/admin/settings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "save",
          key: "telegram",
          value: { enabled, token, brand, approver, chatId, admins },
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        toast.error(data.error ?? "Telegram ayarları kaydedilemedi.");
        return false;
      }
      toast.success("Telegram ayarları kaydedildi.");
      return true;
    } finally {
      setBusy(false);
    }
  };

  const runTest = async () => {
    if (!enabled) {
      toast.error("Telegram bildirimleri kapalı.");
      return;
    }
    setBusy(true);
    try {
      const res = await fetch("/api/admin/settings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "telegram-test", token, chatId }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        toast.error(data.error ?? "Test mesajı gönderilemedi.");
        return;
      }
      toast.success(data.message);
    } catch {
      toast.error("Bağlantı hatası, tekrar deneyin.");
    } finally {
      setBusy(false);
    }
  };

  const submitAdmin = () => {
    const errs = validateFields(ADMIN_FIELDS, form);
    setErrors(errs);
    if (Object.keys(errs).length > 0) return;

    setAdmins((prev) => [...prev, { id: String(Date.now()), name: form.name, chatId: form.chatId }]);
    toast.success(`“${form.name}” yönetici listesine eklendi — Kaydet'e basın.`);
    setForm({ name: "", chatId: "" });
    setErrors({});
    setAddOpen(false);
  };

  return (
    <div className="space-y-4">
      <PageHeader
        icon={Send}
        title="Telegram Bot"
        countLabel="entegrasyon"
        description="Bildirim botu durumu, bot ayarları ve yönetici Telegram hesapları."
        action={
          <Badge tone={enabled ? "success" : "neutral"}>
            <span className={`mr-1.5 size-1.5 rounded-full ${enabled ? "bg-success" : "bg-fg-faint"}`} />
            Bot {enabled ? "Açık" : "Kapalı"}
          </Badge>
        }
      />

      <SettingsCard title="Genel" description="Ayarlar Kaydet ile kalıcı olarak kaydedilir.">
        <Toggle
          checked={enabled}
          onChange={setEnabled}
          label="Telegram Bildirimleri"
          hint="Yatırım, çekim, KYC ve risk olayları için anlık bildirim gönderilir."
        />
        <Grid2>
          <Field label="Bot Token" hint="BotFather'dan alınan token.">
            <TextInput value={token} onChange={setToken} mono placeholder="123456:ABC-DEF…" />
          </Field>
          <Field label="Marka Adı">
            <TextInput value={brand} onChange={setBrand} />
          </Field>
          <Field label="Onay / Red Operatörü">
            <TextInput value={approver} onChange={setApprover} placeholder="operatör kullanıcı adı" />
          </Field>
          <Field label="Bildirim Chat ID">
            <TextInput value={chatId} onChange={setChatId} mono />
          </Field>
        </Grid2>
      </SettingsCard>

      <SettingsCard
        title="Yönetici Telegram ID'leri"
        description="Bildirimlerin iletileceği yönetici hesapları."
        action={
          <button
            type="button"
            onClick={() => {
              setForm({ name: "", chatId: "" });
              setErrors({});
              setAddOpen(true);
            }}
            className="inline-flex items-center gap-1.5 rounded-md bg-primary px-3 py-1.5 text-[13px] font-medium text-primary-fg transition-colors hover:bg-primary-hover"
          >
            <Plus className="size-3.5" /> Ekle
          </button>
        }
      >
        <div className="overflow-hidden rounded-lg border border-line">
          <table className="w-full text-sm">
            <thead className="bg-sunken">
              <tr className="text-left text-[12.5px] text-fg-muted">
                <th className="px-4 py-2.5 font-medium">İsim</th>
                <th className="px-4 py-2.5 font-medium">Chat ID</th>
                <th className="px-4 py-2.5 text-right font-medium">İşlem</th>
              </tr>
            </thead>
            <tbody>
              {admins.map((a) => (
                <tr key={a.id} className="border-t border-line">
                  <td className="px-4 py-3 font-medium text-fg">{a.name}</td>
                  <td className="px-4 py-3 font-mono text-[12.5px] text-fg-secondary">{a.chatId}</td>
                  <td className="px-4 py-3 text-right">
                    <button
                      type="button"
                      aria-label="Sil"
                      onClick={() => setAdmins((prev) => prev.filter((x) => x.id !== a.id))}
                      className="rounded-md p-1.5 text-fg-faint transition-colors hover:bg-danger-soft hover:text-danger"
                    >
                      <Trash2 className="size-4" />
                    </button>
                  </td>
                </tr>
              ))}
              {admins.length === 0 && (
                <tr>
                  <td colSpan={3} className="px-4 py-6 text-center text-[13px] text-fg-muted">
                    Kayıtlı yönetici yok.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </SettingsCard>

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          disabled={busy}
          onClick={() => void runTest()}
          className="inline-flex h-10 items-center gap-2 rounded-lg border border-line bg-surface px-4 text-sm font-medium text-fg-secondary transition-colors hover:bg-fill-1 disabled:opacity-60"
        >
          <Send className="size-4" /> {busy ? "Gönderiliyor…" : "Test Mesajı Gönder"}
        </button>
      </div>

      <FormModal
        open={addOpen}
        title="Yönetici Telegram ID'si Ekle"
        description="Bildirimlerin iletileceği yeni bir yönetici hesabı ekleyin."
        fields={ADMIN_FIELDS}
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
        onClose={() => setAddOpen(false)}
        onSubmit={submitAdmin}
        submitLabel="Ekle"
      />

      <SaveBar note="Son değişiklikler kaydedilmedi." onSave={save} />
    </div>
  );
}
