"use client";

import { useState } from "react";
import { Smartphone, RefreshCw } from "lucide-react";
import { PageHeader } from "@/components/ui/page-header";
import { Badge } from "@/components/ui/badge";
import { SettingsCard, Field, TextInput, Toggle, SaveBar } from "@/components/ui/settings";
import { useToast } from "@/components/ui/toast";

interface StoreValue {
  enabled?: boolean;
  url?: string;
  minVersion?: string;
}

interface MobileAppInitial {
  ios?: StoreValue;
  android?: StoreValue;
}

export function MobileAppView({ initial }: { initial: MobileAppInitial | null }) {
  const toast = useToast();
  const [iosOn, setIosOn] = useState(initial?.ios?.enabled ?? true);
  const [iosUrl, setIosUrl] = useState(initial?.ios?.url ?? "https://apps.apple.com/app/heraklesbet/id6449812345");
  const [iosVer, setIosVer] = useState(initial?.ios?.minVersion ?? "3.2.0");
  const [andOn, setAndOn] = useState(initial?.android?.enabled ?? true);
  const [andUrl, setAndUrl] = useState(
    initial?.android?.url ?? "https://cdn.heraklesbet.com/app/heraklesbet-latest.apk",
  );
  const [andVer, setAndVer] = useState(initial?.android?.minVersion ?? "3.1.5");
  const [busy, setBusy] = useState(false);

  const validUrl = (u: string) => /^https?:\/\/\S+\.\S+/.test(u);

  const save = async (): Promise<boolean> => {
    if (!validUrl(iosUrl) || !validUrl(andUrl)) {
      toast.error("Geçersiz URL — http(s) ile başlayan tam adres girin.");
      return false;
    }
    setBusy(true);
    try {
      const res = await fetch("/api/admin/settings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "save",
          key: "mobile_app",
          value: {
            ios: { enabled: iosOn, url: iosUrl, minVersion: iosVer },
            android: { enabled: andOn, url: andUrl, minVersion: andVer },
          },
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        toast.error(data.error ?? "Ayarlar kaydedilemedi.");
        return false;
      }
      toast.success("Mobil uygulama ayarları kaydedildi.");
      return true;
    } finally {
      setBusy(false);
    }
  };

  /** Mağaza bağlantılarını gerçekten sorgular (HEAD isteği). */
  const refresh = async () => {
    setBusy(true);
    try {
      const results: string[] = [];
      for (const [label, url] of [
        ["iOS", iosUrl],
        ["Android", andUrl],
      ] as const) {
        if (!validUrl(url)) {
          results.push(`${label}: geçersiz URL`);
          continue;
        }
        try {
          const res = await fetch(url, { method: "HEAD", mode: "no-cors", signal: AbortSignal.timeout(8000) });
          // no-cors'da opak yanıt gelir; erişilebilirlik kabul edilir.
          results.push(`${label}: erişilebilir (opaque, type=${res.type})`);
        } catch {
          results.push(`${label}: erişilemiyor`);
        }
      }
      toast.success(results.join(" · "));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      <PageHeader
        icon={Smartphone}
        title="Mobil Uygulama"
        countLabel="kanal"
        description="iOS ve Android indirme bağlantıları — URL ve mağaza durumu."
        action={
          <button
            type="button"
            disabled={busy}
            onClick={() => void refresh()}
            className="inline-flex items-center gap-1.5 rounded-md border border-line bg-surface px-3 py-1.5 text-[13px] font-medium text-fg-secondary transition-colors hover:bg-fill-1 disabled:opacity-60"
          >
            <RefreshCw className="size-3.5" /> {busy ? "Sorgulanıyor…" : "Yenile"}
          </button>
        }
      />

      <SettingsCard
        title="iOS Uygulaması"
        description="App Store bağlantısı ve görünürlük durumu."
        action={<Badge tone={iosOn ? "success" : "neutral"}>{iosOn ? "Yayında" : "Gizli"}</Badge>}
      >
        <Toggle
          checked={iosOn}
          onChange={setIosOn}
          label="App Store'da yayınla"
          hint="Kapalıyken oyuncu uygulamayı göremez."
        />
        <Field label="App Store URL">
          <TextInput value={iosUrl} onChange={setIosUrl} mono />
        </Field>
        <Field label="Minimum sürüm">
          <TextInput value={iosVer} onChange={setIosVer} mono />
        </Field>
      </SettingsCard>

      <SettingsCard
        title="Android Uygulaması"
        description="APK indirme bağlantısı ve görünürlük durumu."
        action={<Badge tone={andOn ? "success" : "neutral"}>{andOn ? "Yayında" : "Gizli"}</Badge>}
      >
        <Toggle
          checked={andOn}
          onChange={setAndOn}
          label="APK indirmeyi aktif et"
          hint="Kapalıyken indirme sayfası 404 döner."
        />
        <Field label="APK URL">
          <TextInput value={andUrl} onChange={setAndUrl} mono />
        </Field>
        <Field label="Minimum sürüm">
          <TextInput value={andVer} onChange={setAndVer} mono />
        </Field>
      </SettingsCard>

      <SaveBar note="Kaydedilmemiş değişiklikler var." onSave={save} />
    </div>
  );
}
