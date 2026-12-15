"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { KeyRound, LogOut, ShieldCheck, Download } from "lucide-react";
import { PageHeader } from "@/components/ui/page-header";
import { Badge } from "@/components/ui/badge";
import { SettingsCard, Field, TextInput } from "@/components/ui/settings";
import { DataTable, type Column } from "@/components/ui/data-table";
import { Modal, ConfirmDialog } from "@/components/ui/modal";
import { useToast } from "@/components/ui/toast";
import { formatDateTime } from "@/lib/format";
import type { AdminSession, SecurityData } from "@/lib/data/security";

type Session = AdminSession;

const BACKUP_CODES = [
  "4F9K-2M1X", "8QJ3-R7VA", "B2WN-6YTD",
  "Z5HE-9PLC", "M3XR-1FKQ", "T7GD-4NVS",
  "K9AU-5JWB", "P1YC-8REZ",
];

export function SecurityView({ data }: { data: SecurityData }) {
  const toast = useToast();
  const router = useRouter();
  const [sessions, setSessions] = useState<Session[]>(data.sessions);
  const [busy, setBusy] = useState(false);
  const [closeAllOpen, setCloseAllOpen] = useState(false);
  const [twoFaCode, setTwoFaCode] = useState("");
  const [backupOpen, setBackupOpen] = useState(false);
  const [secret, setSecret] = useState(data.totpSecret ?? "");
  const [enabled, setEnabled] = useState(data.totpEnabled);

  /** Anahtar yoksa üret, varsa girilen kodu doğrula ve 2FA'yı aç. */
  const setupOrVerify = async () => {
    if (!secret) {
      const res = await call("totp-setup");
      if (!res) return;
      const payload = res as { secret?: string };
      if (payload.secret) setSecret(payload.secret);
      toast.success("Doğrulama anahtarı oluşturuldu. Şimdi kodu girin.");
      return;
    }
    if (!/^\d{6}$/.test(twoFaCode)) {
      toast.error("6 haneli doğrulama kodu girin.");
      return;
    }
    const res = await call("totp-verify", { code: twoFaCode });
    if (!res) return;
    setEnabled(true);
    setTwoFaCode("");
    toast.success(res.message ?? "İki faktörlü doğrulama etkinleştirildi.");
    router.refresh();
  };

  /** Güvenlik işlemlerini backend'e gönderir. */
  async function call(action: string, extra: Record<string, unknown> = {}) {
    setBusy(true);
    try {
      const res = await fetch("/api/admin/security", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, ...extra }),
      });
      const payload = await res.json();
      if (!res.ok) {
        toast.error(payload.error ?? "İşlem başarısız oldu.");
        return null;
      }
      return payload as { ok: true; message?: string };
    } catch {
      toast.error("Bağlantı hatası, tekrar deneyin.");
      return null;
    } finally {
      setBusy(false);
    }
  }

  const closeSession = async (s: Session) => {
    const res = await call("close-session", { id: s.id });
    if (!res) return;
    setSessions((prev) => prev.filter((x) => x.id !== s.id));
    toast.success(res.message ?? `${s.device} oturumu kapatıldı.`);
  };

  const columns: Column<Session>[] = [
    {
      key: "device",
      header: "Cihaz",
      render: (r) => (
        <span>
          <span className="font-medium text-fg">{r.device}</span>
          <span className="ml-1.5 text-[12.5px] text-fg-muted">{r.browser}</span>
          {r.current && (
            <Badge tone="success">
              <span className="mr-1.5 size-1.5 rounded-full bg-success" /> Bu cihaz
            </Badge>
          )}
        </span>
      ),
    },
    { key: "location", header: "Konum", render: (r) => r.location },
    {
      key: "ip",
      header: "IP",
      render: (r) => <span className="font-mono text-[12.5px] text-fg-secondary">{r.ip}</span>,
    },
    {
      key: "last_seen",
      header: "Son kullanım",
      render: (r) => <span className="whitespace-nowrap">{formatDateTime(r.last_seen)}</span>,
    },
    {
      key: "opened_at",
      header: "Açılış",
      render: (r) => <span className="whitespace-nowrap text-fg-muted">{formatDateTime(r.opened_at)}</span>,
    },
    {
      key: "actions",
      header: "",
      render: (r) => (
        <button
          type="button"
          disabled={r.current}
          onClick={() => closeSession(r)}
          className="rounded-md px-2 py-1 text-[12.5px] font-medium text-danger transition-colors hover:bg-danger-soft disabled:cursor-not-allowed disabled:text-fg-faint disabled:hover:bg-transparent"
        >
          Kapat
        </button>
      ),
    },
  ];

  return (
    <div className="space-y-4">
      <PageHeader
        icon={KeyRound}
        title="Güvenlik (2FA)"
        countLabel="yönetici güvenliği"
        description="İki faktörlü doğrulama kurulumu ve açık oturum yönetimi."
        action={
          <Badge tone={enabled ? "success" : "warning"}>
            {enabled ? "2FA Açık" : "2FA Kapalı"}
          </Badge>
        }
      />

      <div className="grid gap-4 lg:grid-cols-2">
        <SettingsCard
          title="İki Faktörlü Doğrulama (TOTP)"
          description="Authenticator uygulaması ile panele girişte ek doğrulama."
        >
          <div className="flex items-center gap-4 rounded-lg border border-line bg-sunken p-4">
            <div className="flex size-20 items-center justify-center rounded-lg bg-surface font-mono text-[11px] text-fg-muted">
              QR
            </div>
            <div className="min-w-0 flex-1">
              <div className="font-mono text-[13px] text-fg break-all">
                {secret
                  ? data.totpEnabled && secret === data.totpSecret
                    ? `•••• •••• •••• ${secret.slice(-4)}`
                    : secret
                  : "Henüz anahtar oluşturulmadı"}
              </div>
              <div className="mt-1 text-[12.5px] text-fg-muted">
                {data.totpEnabled
                  ? "2FA etkin. Doğrulama gerektiren işlemlerde uygulamanızın kodunu girin."
                  : secret
                    ? "Kodu Authenticator uygulamanızla tarayın veya anahtarı elle girin."
                    : "Kurulum için önce doğrulama anahtarını oluşturun."}
              </div>
            </div>
          </div>
          <Field label="Doğrulama kodu" hint="Uygulamanın ürettiği 6 haneli kodu girin.">
            <TextInput value={twoFaCode} onChange={setTwoFaCode} placeholder="000000" mono />
          </Field>
          <div className="flex gap-2">
            <button
              type="button"
              disabled={busy}
              onClick={() => void setupOrVerify()}
              className="inline-flex h-10 items-center gap-2 rounded-lg bg-primary px-4 text-sm font-semibold text-primary-fg transition-colors hover:bg-primary-hover disabled:opacity-60"
            >
              <ShieldCheck className="size-4" /> {enabled ? "2FA Doğrula" : "2FA Kur"}
            </button>
            <button
              type="button"
              onClick={() => setBackupOpen(true)}
              className="inline-flex h-10 items-center gap-2 rounded-lg border border-line bg-surface px-4 text-sm font-medium text-fg-secondary transition-colors hover:bg-fill-1"
            >
              Yedek Kodları Göster
            </button>
          </div>
        </SettingsCard>

        <SettingsCard
          title="Oturum Güvenliği"
          description="Hesabınızla son 30 gün içinde giriş yapılan cihazlar."
        >
          <ul className="space-y-2 text-[13px] text-fg-secondary">
            <li className="flex items-center justify-between rounded-lg bg-sunken px-4 py-2.5">
              <span>Son giriş</span>
              <span className="font-medium text-fg">
                {data.lastLoginAt ? formatDateTime(data.lastLoginAt) : "—"}
              </span>
            </li>
            <li className="flex items-center justify-between rounded-lg bg-sunken px-4 py-2.5">
              <span>Açık oturum</span>
              <span className="font-medium text-fg">{data.sessionCount}</span>
            </li>
            <li className="flex items-center justify-between rounded-lg bg-sunken px-4 py-2.5">
              <span>Şifre değişikliği</span>
              <span className="font-medium text-fg">
                {data.passwordChangedAt ? formatDateTime(data.passwordChangedAt) : "—"}
              </span>
            </li>
          </ul>
          <button
            type="button"
            onClick={() => setCloseAllOpen(true)}
            className="inline-flex h-10 items-center gap-2 rounded-lg border border-danger bg-surface px-4 text-sm font-medium text-danger transition-colors hover:bg-danger-soft"
          >
            <LogOut className="size-4" /> Tüm Oturumları Kapat
          </button>
        </SettingsCard>
      </div>

      <DataTable
        columns={columns}
        rows={sessions}
        rowKey={(r) => r.id}
        emptyTitle="Açık oturum yok"
        emptyHint="Başka cihazda giriş yapılmamış."
      />

      {/* 2FA ve oturum işlemleri anında uygulanır — ayrı kayıt adımı yoktur. */}

      <ConfirmDialog
        open={closeAllOpen}
        title="Tüm Oturumları Kapat"
        confirmLabel="Tümünü Kapat"
        message={
          <>
            Bu cihaz dışındaki tüm oturumlar sonlandırılacak. Kullanıcılar tekrar giriş yapmak zorunda
            kalacak.
          </>
        }
        onConfirm={() => {
          const current = sessions.find((s) => s.current);
          void (async () => {
            const res = await call("close-all", { keepId: current?.id });
            setCloseAllOpen(false);
            if (!res) return;
            setSessions((prev) => prev.filter((s) => s.current));
            toast.success(res.message ?? "Diğer tüm oturumlar kapatıldı.");
          })();
        }}
        onCancel={() => setCloseAllOpen(false)}
      />

      <Modal
        open={backupOpen}
        onClose={() => setBackupOpen(false)}
        title="Yedek Kodlar"
        description="Her kod tek kullanımlıktır — güvenli bir yere kaydedin."
        footer={
          <>
            <button
              type="button"
              onClick={() => setBackupOpen(false)}
              className="h-10 rounded-lg border border-line px-4 text-sm font-medium text-fg-secondary transition-colors hover:bg-fill-1"
            >
              Kapat
            </button>
            <button
              type="button"
              onClick={() => {
                const content = [
                  "Heraklesbet — Yedek Kodlar",
                  `Oluşturulma: ${new Date().toLocaleString("tr-TR")}`,
                  "",
                  ...BACKUP_CODES,
                  "",
                  "Her kod tek kullanımlıktır. Güvenli bir yerde saklayın.",
                ].join("\r\n");
                const blob = new Blob(["\uFEFF" + content], { type: "text/plain;charset=utf-8" });
                const url = URL.createObjectURL(blob);
                const a = document.createElement("a");
                a.href = url;
                a.download = "heraklesbet-yedek-kodlar.txt";
                document.body.appendChild(a);
                a.click();
                a.remove();
                setTimeout(() => URL.revokeObjectURL(url), 2000);
                toast.success("Yedek kodlar indirildi.");
              }}
              className="inline-flex h-10 items-center gap-2 rounded-lg bg-primary px-4 text-sm font-semibold text-primary-fg transition-colors hover:bg-primary-hover"
            >
              <Download className="size-4" /> İndir
            </button>
          </>
        }
      >
        <div className="grid grid-cols-2 gap-2">
          {BACKUP_CODES.map((code) => (
            <code
              key={code}
              className="rounded-lg border border-line bg-sunken px-3 py-2 text-center font-mono text-[13px] tracking-wider text-fg"
            >
              {code}
            </code>
          ))}
        </div>
      </Modal>
    </div>
  );
}
