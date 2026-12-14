"use client";

import { useState } from "react";
import { MessageSquare, Send } from "lucide-react";
import { PageHeader } from "@/components/ui/page-header";
import { Badge } from "@/components/ui/badge";
import { SettingsCard, Field, Grid2, TextInput, Toggle, SaveBar } from "@/components/ui/settings";
import { useToast } from "@/components/ui/toast";

interface SmsInitial {
  enabled?: boolean;
  apiUrl?: string;
  apiKey?: string;
  sender?: string;
}

export function SmsSettingsView({ initial }: { initial: SmsInitial | null }) {
  const toast = useToast();
  const [enabled, setEnabled] = useState(initial?.enabled ?? true);
  const [apiUrl, setApiUrl] = useState(initial?.apiUrl ?? "https://api.sempico.com/sms/send");
  const [apiKey, setApiKey] = useState("");
  const [sender, setSender] = useState(initial?.sender ?? "LACOSTEBET");
  const [testPhone, setTestPhone] = useState("");
  const [busy, setBusy] = useState(false);

  const save = async (): Promise<boolean> => {
    setBusy(true);
    try {
      const value: Record<string, unknown> = { enabled, apiUrl, sender };
      if (apiKey) value.apiKey = apiKey;
      else if (initial?.apiKey) value.apiKey = initial.apiKey;

      const res = await fetch("/api/admin/settings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "save", key: "sms", value }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        toast.error(data.error ?? "Ayarlar kaydedilemedi.");
        return false;
      }
      toast.success("SMS ayarları kaydedildi.");
      return true;
    } finally {
      setBusy(false);
    }
  };

  const runTest = async () => {
    const digits = testPhone.replace(/\D/g, "");
    if (digits.length < 10) {
      toast.error("Geçerli bir telefon numarası girin.");
      return;
    }
    setBusy(true);
    try {
      const res = await fetch("/api/admin/settings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "sms-test", phone: digits }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        toast.error(data.error ?? "Test SMS'i gönderilemedi.");
        return;
      }
      toast.success(data.message);
    } catch {
      toast.error("Bağlantı hatası, tekrar deneyin.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      <PageHeader
        icon={MessageSquare}
        title="SMS Ayarları"
        countLabel="entegrasyon"
        description="Doğrulama ve bildirim SMS'leri için sağlayıcı yapılandırması."
        action={
          <Badge tone={enabled ? "success" : "neutral"}>
            <span className={`mr-1.5 size-1.5 rounded-full ${enabled ? "bg-success" : "bg-fg-faint"}`} />
            SMS {enabled ? "Açık" : "Kapalı"}
          </Badge>
        }
      />

      <SettingsCard title="SMS Durumu">
        <Toggle
          checked={enabled}
          onChange={setEnabled}
          label="SMS gönderimi aktif"
          hint="Kapalıyken kayıt ve çekim doğrulama SMS'leri gönderilemez."
        />
      </SettingsCard>

      <SettingsCard title="Sağlayıcı Ayarları">
        <Grid2>
          <Field label="API Adresi">
            <TextInput value={apiUrl} onChange={setApiUrl} mono />
          </Field>
          <Field label="Erişim Anahtarı" hint="Boş bırakılırsa mevcut anahtar korunur.">
            <TextInput
              value={apiKey}
              onChange={setApiKey}
              type="password"
              placeholder="••••••••••••"
              mono
            />
          </Field>
          <Field label="Gönderici Adı / Sender ID">
            <TextInput value={sender} onChange={setSender} mono />
          </Field>
        </Grid2>
      </SettingsCard>

      <SettingsCard
        title="Test SMS"
        description="Anahtar kayıtlıysa sağlayıcıya gerçek gönderim yapar; yoksa yapılandırma uyarısı döner."
      >
        <Field label="Telefon">
          <TextInput
            value={testPhone}
            onChange={setTestPhone}
            placeholder="+90 5xx xxx xx xx"
          />
        </Field>
        <div>
          <button
            type="button"
            disabled={busy}
            onClick={() => void runTest()}
            className="inline-flex h-10 items-center gap-2 rounded-lg border border-line bg-surface px-4 text-sm font-medium text-fg-secondary transition-colors hover:bg-fill-1 disabled:opacity-60"
          >
            <Send className="size-4" /> {busy ? "Gönderiliyor…" : "Test Gönder"}
          </button>
        </div>
      </SettingsCard>

      <SaveBar note="Kaydedilmemiş değişiklikler var." onSave={save} />
    </div>
  );
}
