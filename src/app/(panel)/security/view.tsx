"use client";

import { useState } from "react";
import { KeyRound, LogOut, ShieldCheck, Download } from "lucide-react";
import { PageHeader } from "@/components/ui/page-header";
import { Badge } from "@/components/ui/badge";
import { SettingsCard, Field, TextInput, SaveBar } from "@/components/ui/settings";
import { DataTable, type Column } from "@/components/ui/data-table";
import { Modal, ConfirmDialog } from "@/components/ui/modal";
import { useToast } from "@/components/ui/toast";
import { formatDateTime } from "@/lib/format";

interface Session {
  id: string;
  device: string;
  browser: string;
  ip: string;
  location: string;
  last_seen: string;
  opened_at: string;
  current: boolean;
}

const BACKUP_CODES = [
  "4F9K-2M1X", "8QJ3-R7VA", "B2WN-6YTD",
  "Z5HE-9PLC", "M3XR-1FKQ", "T7GD-4NVS",
  "K9AU-5JWB", "P1YC-8REZ",
];

const SESSIONS: Session[] = [
  {
    id: "s1",
    device: "Windows 11",
    browser: "Chrome 131",
    ip: "88.245.12.4",
    location: "İstanbul, TR",
    last_seen: "2026-12-07T14:42:00",
    opened_at: "2026-12-07T09:15:00",
    current: true,
  },
  {
    id: "s2",
    device: "iPhone 15",
    browser: "Safari 18",
    ip: "212.98.33.7",
    location: "İzmir, TR",
    last_seen: "2026-12-07T13:58:00",
    opened_at: "2026-12-06T21:04:00",
    current: false,
  },
  {
    id: "s3",
    device: "MacBook Pro",
    browser: "Firefox 133",
    ip: "78.180.44.12",
    location: "Ankara, TR",
    last_seen: "2026-12-05T17:20:00",
    opened_at: "2026-12-05T08:47:00",
    current: false,
  },
];

export function SecurityView() {
  const toast = useToast();
  const [sessions, setSessions] = useState<Session[]>(SESSIONS);
  const [closeAllOpen, setCloseAllOpen] = useState(false);
  const [twoFaCode, setTwoFaCode] = useState("");
  const [backupOpen, setBackupOpen] = useState(false);

  const closeSession = (s: Session) => {
    setSessions((prev) => prev.filter((x) => x.id !== s.id));
    toast.success(`${s.device} oturumu kapatıldı.`);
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
        action={<Badge tone="success">2FA Açık</Badge>}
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
              <div className="font-mono text-[13px] text-fg">JBSWY3DPEHPK3PXP</div>
              <div className="mt-1 text-[12.5px] text-fg-muted">
                Kodu Authenticator uygulamanızla tarayın veya anahtarı elle girin.
              </div>
            </div>
          </div>
          <Field label="Doğrulama kodu" hint="Uygulamanın ürettiği 6 haneli kodu girin.">
            <TextInput value={twoFaCode} onChange={setTwoFaCode} placeholder="000000" mono />
          </Field>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => {
                if (!/^\d{6}$/.test(twoFaCode)) {
                  toast.error("6 haneli doğrulama kodu girin.");
                  return;
                }
                toast.success("İki faktörlü doğrulama yeniden doğrulandı (demo).");
                setTwoFaCode("");
              }}
              className="inline-flex h-10 items-center gap-2 rounded-lg bg-primary px-4 text-sm font-semibold text-primary-fg transition-colors hover:bg-primary-hover"
            >
              <ShieldCheck className="size-4" /> 2FA Kur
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
              <span className="font-medium text-fg">07.12.2026 09:15 · İstanbul</span>
            </li>
            <li className="flex items-center justify-between rounded-lg bg-sunken px-4 py-2.5">
              <span>Başarısız giriş denemesi (30g)</span>
              <span className="font-medium text-fg">2</span>
            </li>
            <li className="flex items-center justify-between rounded-lg bg-sunken px-4 py-2.5">
              <span>Şifre değişikliği</span>
              <span className="font-medium text-fg">14.11.2026</span>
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

      <SaveBar note="2FA değişiklikleri anında uygulanır." />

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
          setSessions((prev) => prev.filter((s) => s.current));
          toast.success("Diğer tüm oturumlar kapatıldı.");
          setCloseAllOpen(false);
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
              onClick={() => toast.success("Yedek kodlar indirildi (demo).")}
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
