"use client";

import Link from "next/link";
import { useState } from "react";
import {
  ArrowLeft,
  BadgeCheck,
  Crown,
  Mail,
  Bell,
  User,
  Wallet,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardHeader } from "@/components/ui/card";
import { Modal } from "@/components/ui/modal";
import { FormModal, validateFields, DetailRows, type FieldDef } from "@/components/ui/form-modal";
import { useToast } from "@/components/ui/toast";
import { exportScope } from "@/components/ui/export-actions";
import { formatDate, formatDateTime, formatTRY } from "@/lib/format";
import type { MemberDetailResult } from "@/lib/data/member-detail";
import { SummaryTab } from "./tabs/summary";
import { KasaTab, TransactionsTab, BetsTab, CasinoTab, TurnoverTab } from "./tabs/finance";
import {
  RequestsTab,
  BonusesTab,
  ReferralTab,
  KycTab,
  RiskTab,
  LoginsTab,
  SecurityTab,
} from "./tabs/misc";

const TABS = [
  { id: "summary", label: "Özet" },
  { id: "kasa", label: "Kasa" },
  { id: "transactions", label: "İşlemler" },
  { id: "bets", label: "Bahisler" },
  { id: "casino", label: "Casino" },
  { id: "turnover", label: "Çevrim" },
  { id: "requests", label: "Talepler" },
  { id: "bonuses", label: "Bonuslar" },
  { id: "referral", label: "Ortaklık" },
  { id: "kyc", label: "KYC" },
  { id: "risk", label: "Risk & Eşleşmeler" },
  { id: "logins", label: "Giriş Geçmişi" },
  { id: "security", label: "Güvenlik (2FA & Cihazlar)" },
] as const;

type TabId = (typeof TABS)[number]["id"];

export function MemberDetailView({
  data,
  initialTab,
}: {
  data: MemberDetailResult;
  initialTab?: string;
}) {
  const [tab, setTab] = useState<TabId>(
    TABS.some((t) => t.id === initialTab) ? (initialTab as TabId) : "summary",
  );
  const toast = useToast();

  const [tronOpen, setTronOpen] = useState(false);
  const [msgKind, setMsgKind] = useState<"mail" | "push" | null>(null);
  const [msgForm, setMsgForm] = useState<Record<string, string>>({ subject: "", message: "" });
  const [msgErrors, setMsgErrors] = useState<Record<string, string>>({});

  const MSG_FIELDS: FieldDef[] = [
    {
      name: "subject",
      label: "Konu",
      required: msgKind === "mail",
      placeholder: "Örn: Yatırım bonusunuz hazır!",
      validate: (v) => (msgKind === "mail" && v.trim().length < 3 ? null : null),
    },
    {
      name: "message",
      label: "Mesaj",
      type: "textarea",
      required: true,
      placeholder: "Üyeye iletilecek metin…",
      validate: (v) => (v.trim().length >= 10 ? null : "Mesaj en az 10 karakter olmalıdır."),
    },
  ];

  const submitMsg = async () => {
    const errs = validateFields(MSG_FIELDS, msgForm);
    setMsgErrors(errs);
    if (Object.keys(errs).length > 0) return;

    try {
      const res = await fetch("/api/admin/members", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: msgKind,
          memberId: data.member.id,
          subject: msgForm.subject,
          message: msgForm.message,
        }),
      });
      const out = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        error?: string;
        message?: string;
      };
      if (!res.ok || out.error) {
        toast.error(out.error ?? "Gönderilemedi.");
        return;
      }
      toast.success(out.message ?? "Gönderildi.");
      setMsgKind(null);
      setMsgForm({ subject: "", message: "" });
      setMsgErrors({});
    } catch {
      toast.error("İşlem sırasında hata oluştu.");
    }
  };

  const m = data.member;
  const fullName = `${m.first_name ?? ""} ${m.last_name ?? ""}`.trim() || m.username;
  const initials = fullName
    .split(" ")
    .map((w) => w[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();

  const verificationLabel =
    m.verification === "verified"
      ? "Doğrulanmış"
      : m.verification === "pending"
        ? "KYC: İncelemede"
        : "KYC: Yok";

  return (
    <div className="space-y-4">
      {/* Üst satır: geri link */}
      <Link
        href="/users"
        className="inline-flex items-center gap-1.5 text-[13px] font-medium text-fg-muted transition-colors hover:text-fg"
      >
        <ArrowLeft className="size-4" />
        Listeye dön
      </Link>

      <div className="grid gap-4 lg:grid-cols-[300px_minmax(0,1fr)]">
        {/* ── Sol profil yan paneli ─────────────────────────────── */}
        <aside className="space-y-4 lg:sticky lg:top-4 lg:self-start">
          <Card>
            <div className="flex items-center gap-3">
              <span className="flex size-12 shrink-0 items-center justify-center rounded-full bg-primary-soft text-base font-semibold text-primary">
                {initials}
              </span>
              <div className="min-w-0">
                <div className="truncate text-[15px] font-semibold text-fg">{fullName}</div>
                <div className="truncate text-[13px] text-fg-muted">
                  #{m.id.slice(-6)} · @{m.username}
                </div>
              </div>
            </div>

            <div className="mt-3 flex flex-wrap gap-1.5">
              {m.is_online ? (
                <Badge tone="success">Çevrimiçi</Badge>
              ) : (
                <Badge tone="neutral">Çevrimdışı</Badge>
              )}
              <Badge tone={m.verification === "verified" ? "success" : "neutral"}>
                {verificationLabel}
              </Badge>
              <Badge tone="primary">
                <Crown className="size-3" /> {m.vip_name}
              </Badge>
              {m.tags[0] && <Badge tone="info">{m.tags[0]}</Badge>}
            </div>

            <dl className="mt-4 space-y-2 border-t border-line pt-3 text-[13px]">
              <Row label="Üyelik" value={formatDate(m.created_at)} />
              <Row label="Son giriş" value={m.last_login_at ? formatDateTime(m.last_login_at) : "—"} />
              <Row label="E-posta" value={m.email ?? "—"} />
              <Row label="Telefon" value={m.phone ? `+90 ${m.phone}` : "—"} />
              <Row label="TCKN" value={m.tckn ?? "—"} />
              <Row label="Para birimi" value={m.currency} />
            </dl>
          </Card>

          {/* Cüzdan */}
          <Card>
            <CardHeader title="Cüzdan" />
            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-lg bg-fill-1 p-3">
                <div className="flex items-center gap-1.5 text-[12.5px] text-fg-muted">
                  <Wallet className="size-3.5" /> Cüzdan bakiyesi
                </div>
                <div className="mt-1 text-lg font-semibold text-fg">{formatTRY(m.balance)}</div>
              </div>
              <div className="rounded-lg bg-fill-1 p-3">
                <div className="flex items-center gap-1.5 text-[12.5px] text-fg-muted">
                  <BadgeCheck className="size-3.5" /> Bonus
                </div>
                <div className="mt-1 text-lg font-semibold text-fg">
                  {formatTRY(data.financial.bonus)}
                </div>
              </div>
            </div>
          </Card>

          {/* TRON cüzdanı */}
          <Card>
            <CardHeader title="TRON Cüzdanı" />
            <div className="rounded-lg bg-sunken p-3">
              <code className="block break-all font-mono text-[12px] leading-relaxed text-fg-secondary">
                {m.tron_wallet ?? "—"}
              </code>
              <div className="mt-2 flex items-center justify-between">
                <span className="text-[12px] text-fg-faint">
                  Son kontrol: {m.tron_checked_at ? formatDate(m.tron_checked_at) : "—"}
                </span>
                <button
                  type="button"
                  onClick={() => setTronOpen(true)}
                  className="rounded-md px-2 py-1 text-[12.5px] font-medium text-primary hover:bg-primary-soft"
                >
                  Detay
                </button>
              </div>
            </div>
          </Card>

          {/* VIP seviye */}
          <Card>
            <CardHeader title="VIP Seviye" />
            <div className="flex items-center justify-between">
              <span className="text-[15px] font-semibold text-fg">{m.vip_name}</span>
              <Badge tone="primary">{m.vip_code}</Badge>
            </div>
            <div className="mt-2 h-2 overflow-hidden rounded-full bg-fill-2">
              <div className="h-full w-1/3 rounded-full bg-primary" />
            </div>
            <div className="mt-1.5 text-[12.5px] text-fg-muted">{m.vip_progress}</div>
            <div className="mt-3 border-t border-line pt-3 text-[13px]">
              <div className="flex items-center justify-between">
                <span className="text-fg-muted">Toplam çevrim</span>
                <span className="font-medium text-fg">
                  {formatTRY(data.financial.turnover)}
                </span>
              </div>
            </div>
          </Card>

          {/* Çevrim durumu */}
          <Card>
            <CardHeader title="Çevrim Durumu" />
            <div className="flex items-center justify-between text-[13px]">
              <span className="text-fg-muted">Durum</span>
              <span className="font-medium text-fg-secondary">Çevrim yok</span>
            </div>
            <div className="mt-1.5 flex items-center justify-between text-[13px]">
              <span className="text-fg-muted">Kalan</span>
              <span className="font-medium text-fg">{formatTRY(0)}</span>
            </div>
          </Card>
        </aside>

        {/* ── Sağ: sekme başlığı + içerik ───────────────────────── */}
        <div className="min-w-0 space-y-4">
          {/* Üye başlığı */}
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex items-start gap-3.5">
              <span className="flex size-11 shrink-0 items-center justify-center rounded-xl border border-line bg-surface shadow-card">
                <User className="size-5 text-fg-secondary" strokeWidth={1.8} />
              </span>
              <div className="min-w-0 pt-0.5">
                <div className="flex flex-wrap items-center gap-2.5">
                  <h1 className="text-xl font-semibold tracking-tight text-fg sm:text-[22px]">
                    {fullName}
                  </h1>
                  <Badge tone={m.status === "active" ? "success" : "warning"}>
                    {m.status === "active" ? "Aktif" : m.status === "suspended" ? "Askıda" : "Silindi"}
                  </Badge>
                </div>
                <p className="mt-1 text-sm text-fg-muted">
                  @{m.username} · Kayıt {formatDate(m.created_at)} · Bakiye{" "}
                  {formatTRY(m.balance)}
                </p>
              </div>
            </div>
            <div className="flex gap-2 pt-1">
              <button
                type="button"
                onClick={() => {
                  setMsgForm({ subject: "", message: "" });
                  setMsgErrors({});
                  setMsgKind("mail");
                }}
                className="inline-flex items-center gap-1.5 rounded-md border border-line bg-surface px-3 py-1.5 text-[13px] font-medium text-fg-secondary transition-colors hover:bg-fill-1"
              >
                <Mail className="size-3.5" /> Üyeye mail gönder
              </button>
              <button
                type="button"
                onClick={() => {
                  setMsgForm({ subject: "", message: "" });
                  setMsgErrors({});
                  setMsgKind("push");
                }}
                className="inline-flex items-center gap-1.5 rounded-md border border-line bg-surface px-3 py-1.5 text-[13px] font-medium text-fg-secondary transition-colors hover:bg-fill-1"
              >
                <Bell className="size-3.5" /> Bildirim gönder
              </button>
            </div>
          </div>

          {/* Sekme çubuğu */}
          <div className="overflow-x-auto">
            <div role="tablist" aria-label="Üye detay sekmeleri" className="flex gap-1 border-b border-line">
              {TABS.map((t) => (
                <button
                  key={t.id}
                  role="tab"
                  aria-selected={tab === t.id}
                  onClick={() => setTab(t.id)}
                  className={`-mb-px whitespace-nowrap border-b-2 px-3 py-2.5 text-[13.5px] font-medium transition-colors ${
                    tab === t.id
                      ? "border-primary text-primary"
                      : "border-transparent text-fg-muted hover:text-fg"
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>

          {/* Sekme içeriği */}
          <div role="tabpanel" className="min-w-0">
            {tab === "summary" && <SummaryTab data={data} />}
            {tab === "kasa" && <KasaTab data={data} />}
            {tab === "transactions" && <TransactionsTab data={data} />}
            {tab === "bets" && <BetsTab data={data} />}
            {tab === "casino" && <CasinoTab data={data} />}
            {tab === "turnover" && <TurnoverTab data={data} />}
            {tab === "requests" && <RequestsTab data={data} />}
            {tab === "bonuses" && <BonusesTab data={data} />}
            {tab === "referral" && <ReferralTab data={data} />}
            {tab === "kyc" && <KycTab data={data} />}
            {tab === "risk" && <RiskTab data={data} />}
            {tab === "logins" && <LoginsTab data={data} />}
            {tab === "security" && <SecurityTab data={data} />}
          </div>
        </div>
      </div>

      <Modal
        open={tronOpen}
        onClose={() => setTronOpen(false)}
        title="TRON Cüzdan Detayı"
        description={`@${m.username} · otomatik kontrol geçmişi`}
        footer={
          <button
            type="button"
            onClick={() => setTronOpen(false)}
            className="h-10 rounded-lg border border-line px-4 text-sm font-medium text-fg-secondary transition-colors hover:bg-fill-1"
          >
            Kapat
          </button>
        }
      >
        <DetailRows
          rows={[
            [
              "Cüzdan adresi",
              <code key="w" className="break-all font-mono text-[12px]">
                {m.tron_wallet ?? "—"}
              </code>,
            ],
            ["Son kontrol", m.tron_checked_at ? formatDateTime(m.tron_checked_at) : "—"],
            ["Ağ", "TRON (TRC20)"],
            ["Bakiye", formatTRY(m.balance)],
            [
              "Durum",
              <Badge key="b" tone={m.tron_wallet ? "success" : "neutral"}>
                {m.tron_wallet ? "Doğrulandı" : "Tanımsız"}
              </Badge>,
            ],
          ]}
        />
      </Modal>

      <FormModal
        open={msgKind !== null}
        title={msgKind === "mail" ? "Üyeye E-posta Gönder" : "Üyeye Bildirim Gönder"}
        description={`Hedef: @${m.username}`}
        fields={MSG_FIELDS}
        values={msgForm}
        errors={msgErrors}
        onChange={(name, value) => {
          setMsgForm((prev) => ({ ...prev, [name]: value }));
          setMsgErrors((prev) => {
            if (!prev[name]) return prev;
            const next = { ...prev };
            delete next[name];
            return next;
          });
        }}
        onClose={() => setMsgKind(null)}
        onSubmit={submitMsg}
        submitLabel="Gönder"
      />
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-baseline justify-between gap-3">
      <dt className="shrink-0 text-fg-muted">{label}</dt>
      <dd className="truncate text-right font-medium text-fg-secondary">{value}</dd>
    </div>
  );
}

/** Ortak dışa aktarma butonları — tablolarda tekrar eder */
export function ExportButtons({ scope = "üye listesi" }: { scope?: string }) {
  const toast = useToast();
  const run = (label: string, format: "csv" | "excel") => {
    if (exportScope(scope, format)) toast.success(`Liste ${label} olarak indirildi.`);
    else toast.error("İndirilecek tablo bulunamadı.");
  };
  return (
    <div className="flex gap-2">
      <button
        type="button"
        onClick={() => run("CSV", "csv")}
        className="rounded-md border border-line bg-surface px-3 py-1.5 text-[13px] font-medium text-fg-secondary transition-colors hover:bg-fill-1"
      >
        CSV İndir
      </button>
      <button
        type="button"
        onClick={() => run("Excel", "excel")}
        className="rounded-md border border-line bg-surface px-3 py-1.5 text-[13px] font-medium text-fg-secondary transition-colors hover:bg-fill-1"
      >
        Excel&apos;e Aktar
      </button>
    </div>
  );
}
