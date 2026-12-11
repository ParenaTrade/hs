"use client";

import { useState } from "react";
import { Mail, Send } from "lucide-react";
import { PageHeader } from "@/components/ui/page-header";
import { Badge } from "@/components/ui/badge";
import { SettingsCard, Field, Grid2, TextInput, Toggle, SaveBar } from "@/components/ui/settings";
import { useToast } from "@/components/ui/toast";

export function MailSettingsView() {
  const toast = useToast();
  const [enabled, setEnabled] = useState(true);
  const [host, setHost] = useState("smtp.heraklesbet.com");
  const [port, setPort] = useState("587");
  const [username, setUsername] = useState("noreply@heraklesbet.com");
  const [password, setPassword] = useState("");
  const [from, setFrom] = useState("Heraklesbet <noreply@heraklesbet.com>");
  const [testTo, setTestTo] = useState("");

  return (
    <div className="space-y-4">
      <PageHeader
        icon={Mail}
        title="SMTP Ayarları"
        countLabel="entegrasyon"
        description="E-posta gönderimi için SMTP sunucu yapılandırması ve test gönderimi."
        action={
          <Badge tone={enabled ? "success" : "neutral"}>
            <span className={`mr-1.5 size-1.5 rounded-full ${enabled ? "bg-success" : "bg-fg-faint"}`} />
            SMTP {enabled ? "Açık" : "Kapalı"}
          </Badge>
        }
      />

      <SettingsCard title="SMTP Durumu">
        <Toggle
          checked={enabled}
          onChange={setEnabled}
          label="E-posta gönderimi aktif"
          hint="Kapalıyken doğrulama ve bildirim e-postaları gönderilmez."
        />
      </SettingsCard>

      <SettingsCard
        title="SMTP Sunucusu"
        description="SSL/TLS bağlantıları 465, STARTTLS bağlantıları 587 portunda çalışır."
      >
        <Grid2>
          <Field label="Host">
            <TextInput value={host} onChange={setHost} mono />
          </Field>
          <Field label="Port">
            <TextInput value={port} onChange={setPort} mono />
          </Field>
          <Field label="Kullanıcı Adı">
            <TextInput value={username} onChange={setUsername} mono />
          </Field>
          <Field label="Parola" hint="Boş bırakırsanız mevcut parola korunur.">
            <TextInput
              value={password}
              onChange={setPassword}
              type="password"
              placeholder="••••••••"
              mono
            />
          </Field>
          <Field label="Gönderen (From)" className="sm:col-span-2">
            <TextInput value={from} onChange={setFrom} />
          </Field>
        </Grid2>
      </SettingsCard>

      <SettingsCard title="Test E-postası" description="Yapılandırmayı doğrulamak için tek gönderim yapın.">
        <Field label="Alıcı">
          <TextInput
            value={testTo}
            onChange={setTestTo}
            placeholder="ornek@heraklesbet.com"
            type="email"
          />
        </Field>
        <div>
          <button
            type="button"
            onClick={() => {
              if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(testTo)) {
                toast.error("Geçerli bir e-posta adresi girin.");
                return;
              }
              toast.success(`Test e-postası ${testTo} adresine gönderildi (demo).`);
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
