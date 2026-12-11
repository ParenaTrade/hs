"use client";

import { useState } from "react";
import { MessageSquare, Send } from "lucide-react";
import { PageHeader } from "@/components/ui/page-header";
import { Badge } from "@/components/ui/badge";
import { SettingsCard, Field, Grid2, TextInput, Toggle, SaveBar } from "@/components/ui/settings";
import { useToast } from "@/components/ui/toast";

export function SmsSettingsView() {
  const toast = useToast();
  const [enabled, setEnabled] = useState(true);
  const [apiUrl, setApiUrl] = useState("https://api.sempico.com/sms/send");
  const [apiKey, setApiKey] = useState("");
  const [sender, setSender] = useState("LACOSTEBET");
  const [testPhone, setTestPhone] = useState("");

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

      <SettingsCard title="Test SMS" description="Yapılandırmayı doğrulamak için tek gönderim yapın.">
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
            onClick={() => {
              const digits = testPhone.replace(/\D/g, "");
              if (digits.length < 10) {
                toast.error("Geçerli bir telefon numarası girin.");
                return;
              }
              toast.success(`Test SMS'i ${testPhone} numarasına gönderildi (demo).`);
            }}
            className="inline-flex h-10 items-center gap-2 rounded-lg border border-line bg-surface px-4 text-sm font-medium text-fg-secondary transition-colors hover:bg-fill-1"
          >
            <Send className="size-4" /> Test Gönder
          </button>
        </div>
      </SettingsCard>

      <SaveBar note="Kaydedilmemiş değişiklikler var." />
    </div>
  );
}
