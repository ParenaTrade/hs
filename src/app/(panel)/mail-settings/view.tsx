"use client";

import { useState } from "react";
import { Mail, Send } from "lucide-react";
import { PageHeader } from "@/components/ui/page-header";
import { Badge } from "@/components/ui/badge";
import { SettingsCard, Field, Grid2, TextInput, Toggle, SaveBar } from "@/components/ui/settings";
import { useToast } from "@/components/ui/toast";

interface SmtpInitial {
  enabled?: boolean;
  host?: string;
  port?: string;
  username?: string;
  password?: string;
  from?: string;
}

/** Ayarları backend'e gönderir; başarıda true. */
async function postSettings(payload: Record<string, unknown>): Promise<{ ok: boolean; error?: string }> {
  try {
    const res = await fetch("/api/admin/settings", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    return { ok: res.ok && Boolean(data.ok), error: data.error };
  } catch (e) {
    return { ok: false, error: (e as Error).message };
  }
}

export function MailSettingsView({ initial }: { initial: SmtpInitial | null }) {
  const toast = useToast();
  const [enabled, setEnabled] = useState(initial?.enabled ?? true);
  const [host, setHost] = useState(initial?.host ?? "smtp.heraklesbet.com");
  const [port, setPort] = useState(initial?.port ?? "587");
  const [username, setUsername] = useState(initial?.username ?? "noreply@heraklesbet.com");
  const [password, setPassword] = useState("");
  const [from, setFrom] = useState(initial?.from ?? "Heraklesbet <noreply@heraklesbet.com>");
  const [testTo, setTestTo] = useState("");
  const [busy, setBusy] = useState(false);

  const save = async (): Promise<boolean> => {
    setBusy(true);
    try {
      const value: Record<string, unknown> = { enabled, host, port, username, from };
      // Parola boş bırakıldıysa mevcut parola korunur.
      if (password) value.password = password;
      else if (initial?.password) value.password = initial.password;

      const res = await postSettings({ action: "save", key: "smtp", value });
      if (!res.ok) {
        toast.error(res.error ?? "Ayarlar kaydedilemedi.");
        return false;
      }
      toast.success("SMTP ayarları kaydedildi.");
      return true;
    } finally {
      setBusy(false);
    }
  };

  const runTest = async () => {
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(testTo)) {
      toast.error("Geçerli bir e-posta adresi girin.");
      return;
    }
    setBusy(true);
    try {
      const res = await fetch("/api/admin/settings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "smtp-test", host, port }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        toast.error(data.error ?? "SMTP testi başarısız oldu.");
        return;
      }
      toast.success(`${data.message} — alıcı: ${testTo}`);
    } catch {
      toast.error("Bağlantı hatası, tekrar deneyin.");
    } finally {
      setBusy(false);
    }
  };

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

      <SettingsCard
        title="Bağlantı Testi"
        description="SMTP sunucusuna gerçek bir bağlantı kurup yanıtını (banner) doğrular."
      >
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
            disabled={busy}
            onClick={() => void runTest()}
            className="inline-flex h-10 items-center gap-2 rounded-lg border border-line bg-surface px-4 text-sm font-medium text-fg-secondary transition-colors hover:bg-fill-1 disabled:opacity-60"
          >
            <Send className="size-4" /> {busy ? "Test ediliyor…" : "Test Gönder"}
          </button>
        </div>
      </SettingsCard>

      <SaveBar note="Kaydedilmemiş değişiklikler var." onSave={save} />
    </div>
  );
}
