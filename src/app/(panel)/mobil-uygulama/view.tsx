"use client";

import { Smartphone, RefreshCw } from "lucide-react";
import { PageHeader } from "@/components/ui/page-header";
import { Badge } from "@/components/ui/badge";
import { SettingsCard, Field, TextInput, Toggle, SaveBar } from "@/components/ui/settings";
import { useToast } from "@/components/ui/toast";

export function MobileAppView() {
  const toast = useToast();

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
            onClick={() => toast.success("Mağaza bağlantıları yeniden sorgulandı (demo).")}
            className="inline-flex items-center gap-1.5 rounded-md border border-line bg-surface px-3 py-1.5 text-[13px] font-medium text-fg-secondary transition-colors hover:bg-fill-1"
          >
            <RefreshCw className="size-3.5" /> Yenile
          </button>
        }
      />

      <SettingsCard
        title="iOS Uygulaması"
        description="App Store bağlantısı ve görünürlük durumu."
        action={<Badge tone="success">Yayında</Badge>}
      >
        <Toggle checked label="App Store'da yayınla" hint="Kapalıyken oyuncu uygulamayı göremez." />
        <Field label="App Store URL">
          <TextInput value="https://apps.apple.com/app/heraklesbet/id6449812345" mono />
        </Field>
        <Field label="Minimum sürüm">
          <TextInput value="3.2.0" mono />
        </Field>
      </SettingsCard>

      <SettingsCard
        title="Android Uygulaması"
        description="APK indirme bağlantısı ve görünürlük durumu."
        action={<Badge tone="success">Yayında</Badge>}
      >
        <Toggle checked label="APK indirmeyi aktif et" hint="Kapalıyken indirme sayfası 404 döner." />
        <Field label="APK URL">
          <TextInput value="https://cdn.heraklesbet.com/app/heraklesbet-latest.apk" mono />
        </Field>
        <Field label="Minimum sürüm">
          <TextInput value="3.1.5" mono />
        </Field>
      </SettingsCard>

      <SaveBar note="Kaydedilmemiş değişiklikler var." />
    </div>
  );
}
