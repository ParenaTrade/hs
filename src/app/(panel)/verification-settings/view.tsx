"use client";

import { useState } from "react";
import { ShieldCheck } from "lucide-react";
import { PageHeader } from "@/components/ui/page-header";
import { Segment } from "@/components/ui/segment";
import { SettingsCard, Field, Toggle, Select, SaveBar } from "@/components/ui/settings";
import { useToast } from "@/components/ui/toast";

interface Rule {
  id: string;
  title: string;
  description: string;
  enabled: boolean;
  channel: string;
  updated: string;
}

const SMS_RULES: Rule[] = [
  {
    id: "sms-api",
    title: "SMS API (Sempico)",
    description: "SMS sağlayıcı entegrasyonu üzerinden doğrulama kodu gönderilir.",
    enabled: true,
    channel: "telefon",
    updated: "05.12.2026 14:32",
  },
  {
    id: "sms-register",
    title: "Kayıt doğrulaması",
    description: "Yeni üye kaydında telefon numarası doğrulaması istenir.",
    enabled: true,
    channel: "telefon",
    updated: "03.12.2026 09:10",
  },
  {
    id: "sms-withdraw",
    title: "Para çekme doğrulaması",
    description: "Çekim talebi öncesi SMS kodu ile onay alınır.",
    enabled: true,
    channel: "telefon",
    updated: "01.12.2026 18:44",
  },
  {
    id: "sms-forgot",
    title: "Şifremi unuttum kanalı",
    description: "Şifre sıfırlama adımlarında doğrulama kanalı olarak SMS kullanılır.",
    enabled: false,
    channel: "e-posta",
    updated: "28.11.2026 11:05",
  },
];

const MAIL_RULES: Rule[] = [
  {
    id: "mail-smtp",
    title: "SMTP",
    description: "E-posta gönderimi SMTP sunucusu üzerinden yapılır.",
    enabled: true,
    channel: "e-posta",
    updated: "05.12.2026 10:21",
  },
  {
    id: "mail-register",
    title: "Kayıt doğrulaması",
    description: "Yeni üyelikte e-posta adresi doğrulama bağlantısı gönderilir.",
    enabled: true,
    channel: "e-posta",
    updated: "02.12.2026 16:58",
  },
  {
    id: "mail-otp",
    title: "Giriş doğrulaması (OTP)",
    description: "Yeni cihazdan girişte e-posta ile tek kullanımlık kod gönderilir.",
    enabled: false,
    channel: "e-posta",
    updated: "30.11.2026 08:12",
  },
  {
    id: "mail-password",
    title: "Şifre değiştirme doğrulaması",
    description: "Şifre değişikliğinde e-posta ile onay bağlantısı gönderilir.",
    enabled: true,
    channel: "e-posta",
    updated: "27.11.2026 13:47",
  },
];

const CHANNEL_OPTIONS = [
  { value: "telefon", label: "Telefon doğrulama istemi" },
  { value: "e-posta", label: "E-posta doğrulama istemi" },
  { value: "ikisi", label: "İkisi birden" },
];

function RuleCard({ rule, onToggle, onChannel }: { rule: Rule; onToggle: () => void; onChannel: (v: string) => void }) {
  return (
    <section className="rounded-xl border border-line bg-surface p-4 shadow-card">
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <h3 className="text-[14px] font-semibold text-fg">{rule.title}</h3>
          <p className="mt-0.5 text-[13px] text-fg-muted">{rule.description}</p>
        </div>
        <Toggle checked={rule.enabled} onChange={onToggle} label="" />
      </div>
      <div className="mt-3 grid gap-4 sm:grid-cols-2">
        <Field label="Doğrulama kanalı">
          <Select value={rule.channel} onChange={onChannel} options={CHANNEL_OPTIONS} />
        </Field>
        <div className="self-end text-right text-[12.5px] text-fg-faint">
          Son güncelleme: {rule.updated}
        </div>
      </div>
    </section>
  );
}

/**
 * DB'deki kural durumlarını yerleşik tanımlarla birleştirir
 * (description/title gibi metinler tanımlarda kalır; enabled/channel DB'den gelir).
 */
function mergeRules(
  defaults: Rule[],
  saved: Array<{ id: string; enabled?: boolean; channel?: string; updated?: string }> | undefined,
): Rule[] {
  if (!saved || saved.length === 0) return defaults;
  const byId = new Map(saved.map((s) => [s.id, s]));
  return defaults.map((d) => {
    const s = byId.get(d.id);
    return s
      ? {
          ...d,
          enabled: s.enabled ?? d.enabled,
          channel: s.channel ?? d.channel,
          updated: s.updated ?? d.updated,
        }
      : d;
  });
}

export function VerificationSettingsView({
  initial,
}: {
  initial?: {
    sms?: Array<{ id: string; enabled?: boolean; channel?: string; updated?: string }>;
    mail?: Array<{ id: string; enabled?: boolean; channel?: string; updated?: string }>;
  } | null;
}) {
  const toast = useToast();
  const [tab, setTab] = useState("sms");
  const [smsRules, setSmsRules] = useState(() => mergeRules(SMS_RULES, initial?.sms));
  const [mailRules, setMailRules] = useState(() => mergeRules(MAIL_RULES, initial?.mail));
  const [busy, setBusy] = useState(false);

  const rules = tab === "sms" ? smsRules : mailRules;
  const setRules = tab === "sms" ? setSmsRules : setMailRules;

  const toggle = (id: string) =>
    setRules((prev) => prev.map((r) => (r.id === id ? { ...r, enabled: !r.enabled } : r)));
  const channel = (id: string, v: string) =>
    setRules((prev) => prev.map((r) => (r.id === id ? { ...r, channel: v } : r)));

  const save = async (): Promise<boolean> => {
    setBusy(true);
    try {
      const strip = (list: Rule[]) =>
        list.map((r) => ({
          id: r.id,
          title: r.title,
          enabled: r.enabled,
          channel: r.channel,
          updated: new Date().toLocaleString("tr-TR", {
            day: "2-digit",
            month: "2-digit",
            year: "numeric",
            hour: "2-digit",
            minute: "2-digit",
          }),
        }));
      const res = await fetch("/api/admin/settings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "save",
          key: "verification",
          value: { sms: strip(smsRules), mail: strip(mailRules) },
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        toast.error(data.error ?? "Kurallar kaydedilemedi.");
        return false;
      }
      // Görünümdeki "Son güncelleme" alanlarını tazele.
      const now = new Date().toLocaleString("tr-TR", {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      });
      setSmsRules((prev) => prev.map((r) => ({ ...r, updated: now })));
      setMailRules((prev) => prev.map((r) => ({ ...r, updated: now })));
      toast.success("Doğrulama kuralları kaydedildi.");
      return true;
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      <PageHeader
        icon={ShieldCheck}
        title="Doğrulama Ayarları"
        countLabel="yapılandırma"
        description="SMS ve e-posta doğrulama kuralları — kanal ve etkinlik yönetimi."
      />

      <div className="max-w-md">
        <Segment
          value={tab}
          onChange={setTab}
          options={[
            { value: "sms", label: `SMS (${smsRules.length})` },
            { value: "mail", label: `E-posta (${mailRules.length})` },
          ]}
        />
      </div>

      <SettingsCard
        title={tab === "sms" ? "SMS Doğrulama Kuralları" : "E-posta Doğrulama Kuralları"}
        description="Her kural için kanal seçin ve etkinliği değiştirin."
      >
        <div className="space-y-4">
          {rules.map((r) => (
            <RuleCard
              key={r.id}
              rule={r}
              onToggle={() => toggle(r.id)}
              onChannel={(v) => channel(r.id, v)}
            />
          ))}
        </div>
      </SettingsCard>

      <SaveBar note="Kaydedilmemiş değişiklikler var." onSave={save} />
    </div>
  );
}
