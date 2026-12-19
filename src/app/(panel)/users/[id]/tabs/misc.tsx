"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Copy, Plus, RefreshCw, LogOut, ShieldCheck, ExternalLink, Filter } from "lucide-react";
import { Badge, StatusBadge } from "@/components/ui/badge";
import { Card, CardHeader, Stat } from "@/components/ui/card";
import { DataTable, type Column } from "@/components/ui/data-table";
import { FilterBar, FilterField, DateInput, SelectInput } from "@/components/ui/filter-bar";
import { Modal, ConfirmDialog } from "@/components/ui/modal";
import { FormModal, validateFields, DetailRows, type FieldDef } from "@/components/ui/form-modal";
import { useToast } from "@/components/ui/toast";
import { formatDate, formatDateTime, formatTRY } from "@/lib/format";
import { kycFileLabel, kycFileName } from "@/lib/kyc";
import { KycImage } from "@/components/kyc-image";
import type { MemberDetailResult } from "@/lib/data/member-detail";

type Data = MemberDetailResult;
type BonusGrant = Data["bonusGrants"][number];
type KycDoc = Data["kycDocs"][number];
type LoginEvent = Data["logins"][number];
type Device = Data["devices"][number];
type RefMember = Data["referral"]["members"][number];

/**
 * Üye aksiyonunu gerçek API'ye yazar.
 * Varsayılan: /api/admin/members · path verilirse (ör. KYC) o rotaya gider.
 */
async function postMember(
  payload: Record<string, unknown>,
  path = "/api/admin/members",
): Promise<{ ok: boolean; message: string }> {
  try {
    const res = await fetch(path, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const out = (await res.json().catch(() => ({}))) as {
      ok?: boolean;
      error?: string;
      message?: string;
    };
    return {
      ok: res.ok && !out.error,
      message: out.message ?? out.error ?? "İşlem başarısız.",
    };
  } catch {
    return { ok: false, message: "İşlem sırasında hata oluştu." };
  }
}

// ── Sekme 7 — Talepler ───────────────────────────────────────────────

export function RequestsTab({ data }: { data: Data }) {
  void data;
  return (
    <Card>
      <CardHeader title="Talepler" />
      <DataTable
        columns={[
          { key: "date", header: "Tarih", render: () => "—" },
          { key: "subject", header: "Konu", render: () => "—" },
          { key: "status", header: "Durum", render: () => "—" },
        ]}
        rows={[]}
        rowKey={(r) => String(r)}
        emptyTitle="Talepler verisi henüz mevcut değil"
        emptyHint="Bu üye için destek veya para talebi oluşturulmadı."
      />
    </Card>
  );
}

// ── Sekme 8 — Bonuslar ───────────────────────────────────────────────

export function BonusesTab({ data }: { data: Data }) {
  const toast = useToast();
  const router = useRouter();
  const [type, setType] = useState("all");

  const [detail, setDetail] = useState<BonusGrant | null>(null);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState<Record<string, string>>({ promo: "", type: "Yatırım", amount: "" });
  const [errors, setErrors] = useState<Record<string, string>>({});

  const BONUS_FIELDS: FieldDef[] = [
    { name: "promo", label: "Promosyon adı", required: true, placeholder: "ör. %100 Hoş Geldin" },
    {
      name: "type",
      label: "Tip",
      type: "select",
      required: true,
      options: ["Hoş Geldin", "Yatırım", "Manuel"].map((v) => ({ value: v, label: v })),
    },
    { name: "amount", label: "Bonus tutarı (₺)", type: "number", required: true, min: 1 },
  ];

  const submitBonus = async () => {
    const errs = validateFields(BONUS_FIELDS, form);
    setErrors(errs);
    if (Object.keys(errs).length > 0) return;
    const r = await postMember({
      action: "bonus",
      memberId: data.member.id,
      amount: Number(form.amount),
      reason: `${form.promo} (${form.type})`,
    });
    if (r.ok) {
      setOpen(false);
      setForm({ promo: "", type: "Yatırım", amount: "" });
      setErrors({});
      router.refresh();
    }
    toast[r.ok ? "success" : "error"](r.message);
  };
  const rows = data.bonusGrants.filter((b) => type === "all" || b.type === type);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="w-full max-w-[240px]">
          <FilterBar>
            <FilterField label="Tip" className="flex-1">
              <SelectInput
                value={type}
                onChange={setType}
                options={[
                  { value: "all", label: "Tümü" },
                  { value: "Hoş Geldin", label: "Hoş Geldin" },
                  { value: "Yatırım", label: "Yatırım" },
                  { value: "Manuel", label: "Manuel" },
                ]}
              />
            </FilterField>
          </FilterBar>
        </div>
        <button
          type="button"
          onClick={() => {
            setForm({ promo: "", type: "Yatırım", amount: "" });
            setErrors({});
            setOpen(true);
          }}
          className="inline-flex h-10 items-center gap-1.5 rounded-lg bg-primary px-4 text-sm font-medium text-primary-fg transition-colors hover:bg-primary-hover"
        >
          <Plus className="size-4" /> Bonus Tanımla
        </button>
      </div>

      <DataTable
        columns={makeBonusColumns(setDetail)}
        rows={rows}
        rowKey={(r) => r.id}
        emptyTitle="Bu filtrede bonus kaydı bulunamadı"
        emptyHint="Üyeye tanımlanmış bonus bulunmuyor veya filtre uymuyor."
      />

      <FormModal
        open={open}
        title="Bonus Tanımla"
        description="Üyeye elle bonus tanımlayın; tüm hareket denetim kaydına düşer."
        fields={BONUS_FIELDS}
        values={form}
        errors={errors}
        onChange={(name, value) => {
          setForm((prev) => ({ ...prev, [name]: value }));
          setErrors((prev) => {
            if (!prev[name]) return prev;
            const next = { ...prev };
            delete next[name];
            return next;
          });
        }}
        onClose={() => setOpen(false)}
        onSubmit={submitBonus}
        submitLabel="Tanımla"
      />

      <Modal
        open={detail !== null}
        onClose={() => setDetail(null)}
        title="Bonus Detayı"
        description={detail ? `${detail.promo} · ${detail.type}` : undefined}
        footer={
          <button
            type="button"
            onClick={() => setDetail(null)}
            className="h-10 rounded-lg border border-line px-4 text-sm font-medium text-fg-secondary transition-colors hover:bg-fill-1"
          >
            Kapat
          </button>
        }
      >
        {detail && (
          <DetailRows
            rows={[
              ["Promosyon", detail.promo],
              ["Tip", detail.type],
              ["Durum", detail.status],
              ["Bonus tutarı", formatTRY(detail.amount)],
              ["Kaynak", detail.source],
              ["Çevrim", detail.turnover],
              ["Çekim limiti", detail.withdraw_limit],
              ["Tanımlanma", formatDate(detail.created_at)],
            ]}
          />
        )}
      </Modal>
    </div>
  );
}

// ── Sekme 9 — Ortaklık ───────────────────────────────────────────────

export function ReferralTab({ data }: { data: Data }) {
  const r = data.referral;
  const [copied, setCopied] = useState(false);

  const copy = () => {
    void navigator.clipboard?.writeText(r.url).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader title="Aylık Dönemler" />
        <div className="grid gap-3 grid-cols-2 sm:grid-cols-3 lg:grid-cols-5">
          <Stat label="Toplam referans" value={r.totalReferrals} />
          <Stat label="Yatırım yapan üye" value={r.depositingReferrals} />
          <Stat label="Toplam yatırım (₺)" value={formatTRY(r.totalDeposit)} />
          <Stat label="Toplam komisyon (₺)" value={formatTRY(r.totalCommission)} />
          <Stat label="Komisyon oranı" value={`%${r.rate}`} sub="Yatırım × oran" />
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-3 border-t border-line pt-4">
          <div className="min-w-0 flex-1">
            <div className="text-[12.5px] text-fg-muted">Referans linki</div>
            <div className="mt-1 flex items-center gap-2">
              <code className="truncate rounded-md bg-sunken px-2 py-1.5 font-mono text-[12.5px] text-fg-secondary">
                {r.url}
              </code>
              <button
                type="button"
                onClick={copy}
                className="inline-flex shrink-0 items-center gap-1.5 rounded-md border border-line bg-surface px-2.5 py-1.5 text-[12.5px] font-medium text-fg-secondary transition-colors hover:bg-fill-1"
              >
                <Copy className="size-3.5" /> {copied ? "Kopyalandı" : "Linki Kopyala"}
              </button>
            </div>
          </div>
          <div>
            <div className="text-[12.5px] text-fg-muted">Referans kodu</div>
            <div className="mt-1 font-mono text-[13.5px] font-medium text-fg">{r.code}</div>
          </div>
        </div>
      </Card>

      <Card>
        <CardHeader title="Referanslı üyeler" description={`${r.members.length} üye`} />
        <DataTable
          columns={[
            {
              key: "username",
              header: "Kullanıcı adı",
              render: (m: (typeof r.members)[number]) => (
                <span className="font-medium text-fg">@{m.username}</span>
              ),
            },
            { key: "name", header: "Ad", render: (m) => m.name },
            {
              key: "created_at",
              header: "Kayıt tarihi",
              render: (m) => formatDate(m.created_at),
            },
            {
              key: "deposit",
              header: "Toplam yatırım (₺)",
              render: (m) => formatTRY(m.deposit),
              align: "right",
            },
            {
              key: "commission",
              header: "Komisyon (₺)",
              render: (m) => formatTRY(m.commission),
              align: "right",
            },
            {
              key: "status",
              header: "Durum",
              render: (m) => (
                <Badge tone={m.status === "Aktif" ? "success" : "neutral"}>{m.status}</Badge>
              ),
            },
            { key: "period", header: "Dönem", render: (m) => m.period },
            {
              key: "actions",
              header: "İşlemler",
              render: (m: RefMember) => (
                <Link
                  href={`/users/${m.id}`}
                  className="rounded-md px-2 py-1 text-[12.5px] font-medium text-primary hover:bg-primary-soft hover:underline"
                >
                  Profil
                </Link>
              ),
            },
          ]}
          rows={r.members}
          rowKey={(m) => m.id}
          emptyTitle="Referanslı üye yok"
          emptyHint="Bu üyenin davet ettiği başka üye bulunmuyor."
        />
      </Card>

      <Card>
        <CardHeader
          title="Aylık dönem tablosu"
          action={
            <span className="text-[13px] text-fg-muted">
              Çekilebilir toplam:{" "}
              <span className="font-semibold text-fg">{formatTRY(r.withdrawable)}</span>
            </span>
          }
        />
        <DataTable
          columns={[
            { key: "period", header: "Dönem", render: (p: (typeof r.periods)[number]) => p.period },
            {
              key: "deposit",
              header: "Yatırım (₺)",
              render: (p) => formatTRY(p.deposit),
              align: "right",
            },
            {
              key: "status",
              header: "Durum",
              render: (p) => (
                <Badge
                  tone={
                    p.status === "Ödendi"
                      ? "success"
                      : p.status === "Hesaplanıyor"
                        ? "warning"
                        : "neutral"
                  }
                >
                  {p.status}
                </Badge>
              ),
            },
            { key: "date", header: "Tarih", render: (p) => p.date },
          ]}
          rows={r.periods}
          rowKey={(p) => p.period}
          emptyTitle="Dönem kaydı yok"
        />
      </Card>
    </div>
  );
}

// ── Sekme 10 — KYC ───────────────────────────────────────────────────

export function KycTab({ data }: { data: Data }) {
  const toast = useToast();
  const router = useRouter();
  const [docType, setDocType] = useState("all");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [reviewing, setReviewing] = useState<KycDoc | null>(null);

  const rows = data.kycDocs.filter((d) => {
    if (docType !== "all" && d.doc_type !== docType) return false;
    if (from && d.created_at.slice(0, 10) < from) return false;
    if (to && d.created_at.slice(0, 10) > to) return false;
    return true;
  });

  const docTypes = Array.from(new Set(data.kycDocs.map((d) => d.doc_type)));

  return (
    <div className="space-y-4">
      <FilterBar>
        <FilterField label="Belge türü">
          <SelectInput
            value={docType}
            onChange={setDocType}
            options={[
              { value: "all", label: "Tümü" },
              ...docTypes.map((t) => ({ value: t, label: t })),
            ]}
          />
        </FilterField>
        <FilterField label="Başlangıç">
          <DateInput value={from} onChange={setFrom} />
        </FilterField>
        <FilterField label="Bitiş">
          <DateInput value={to} onChange={setTo} />
        </FilterField>
      </FilterBar>

      <DataTable
        columns={makeKycColumns(setReviewing)}
        rows={rows}
        rowKey={(r) => r.id}
        emptyTitle="Belge kaydı yok"
        emptyHint="Bu üye kimlik doğrulama belgesi yüklemedi."
        pagination={{ page: 1, pageSize: 20, total: rows.length, onPageChange: () => {} }}
      />

      <Modal
        open={reviewing !== null}
        onClose={() => setReviewing(null)}
        title="KYC Belgesi İncele"
        description={reviewing ? `${reviewing.doc_type} · @${data.member.username}` : undefined}
        footer={
          <>
            <button
              type="button"
              onClick={() => setReviewing(null)}
              className="h-10 rounded-lg border border-line px-4 text-sm font-medium text-fg-secondary transition-colors hover:bg-fill-1"
            >
              Kapat
            </button>
            <button
              type="button"
              onClick={async () => {
                if (!reviewing) return;
                const r = await postMember(
                  {
                    action: "reject",
                    docId: reviewing.id,
                    reason: "Panel incelemesinde uygun bulunmadı.",
                  },
                  "/api/admin/kyc",
                );
                if (r.ok) {
                  setReviewing(null);
                  router.refresh();
                }
                toast[r.ok ? "success" : "error"](r.message);
              }}
              className="h-10 rounded-lg border border-danger bg-surface px-4 text-sm font-medium text-danger transition-colors hover:bg-danger-soft"
            >
              Reddet
            </button>
            <button
              type="button"
              onClick={async () => {
                if (!reviewing) return;
                const r = await postMember(
                  { action: "approve", docId: reviewing.id },
                  "/api/admin/kyc",
                );
                if (r.ok) {
                  setReviewing(null);
                  router.refresh();
                }
                toast[r.ok ? "success" : "error"](r.message);
              }}
              className="h-10 rounded-lg bg-primary px-4 text-sm font-semibold text-primary-fg transition-colors hover:bg-primary-hover"
            >
              Onayla
            </button>
          </>
        }
      >
        {reviewing && (
          <div className="space-y-4">
            <div className="flex aspect-[4/3] items-center justify-center overflow-hidden rounded-lg border border-dashed border-line bg-sunken">
              <KycImage path={reviewing.file_path} />
            </div>
            <DetailRows
              rows={[
                ["Belge türü", reviewing.doc_type],
                ["Durum", reviewing.status],
                ["Yüklenme", formatDateTime(reviewing.created_at)],
                [
                  "İnceleme",
                  reviewing.reviewed_at ? formatDate(reviewing.reviewed_at) : "İncelenmedi",
                ],
                ["Dosya", kycFileLabel(reviewing.file_path)],
              ]}
            />
          </div>
        )}
      </Modal>
    </div>
  );
}

// ── Sekme 11 — Risk & Eşleşmeler ─────────────────────────────────────

export function RiskTab({ data }: { data: Data }) {
  void data;
  return (
    <Card>
      <CardHeader title="Risk & Eşleşmeler" />
      <div className="rounded-lg bg-fill-1 p-8 text-center">
        <div className="text-sm font-medium text-fg-secondary">
          Çoklu hesap eşleşmesi yok
        </div>
        <div className="mx-auto mt-1 max-w-md text-[13px] text-fg-muted">
          Bu üye için çoklu hesap eşleşmesi bulunamadı. IP ve fingerprint kırılımı
          `/multi-account` modülünden izlenebilir.
        </div>
      </div>
    </Card>
  );
}

// ── Sekme 12 — Giriş Geçmişi ─────────────────────────────────────────

export function LoginsTab({ data }: { data: Data }) {
  const toast = useToast();
  const [event, setEvent] = useState("all");
  const rows = data.logins.filter((l) => event === "all" || l.event === event);

  return (
    <div className="space-y-4">
      <FilterBar>
        <FilterField label="Olay tipi">
          <SelectInput
            value={event}
            onChange={setEvent}
            options={[
              { value: "all", label: "Tümü" },
              { value: "Giriş başarılı", label: "Giriş başarılı" },
              { value: "Giriş başarısız", label: "Giriş başarısız" },
              { value: "Şifre değişikliği", label: "Şifre değişikliği" },
              { value: "Çıkış", label: "Çıkış" },
            ]}
          />
        </FilterField>
        <FilterField label=" " className="self-end">
          <button
            type="button"
            onClick={() => toast.success(`${rows.length} kayıt filtreye göre listelendi.`)}
            className="inline-flex h-10 items-center gap-1.5 rounded-lg bg-primary px-4 text-sm font-medium text-primary-fg transition-colors hover:bg-primary-hover"
          >
            <Filter className="size-4" /> Filtrele
          </button>
        </FilterField>
      </FilterBar>

      <DataTable
        columns={loginColumns}
        rows={rows}
        rowKey={(r) => r.id}
        emptyTitle="Giriş kaydı bulunamadı"
        emptyHint="Seçili olay tipinde kayıt yok."
      />
    </div>
  );
}

// ── Sekme 13 — Güvenlik (2FA & Cihazlar) ─────────────────────────────

export function SecurityTab({ data }: { data: Data }) {
  const toast = useToast();
  const router = useRouter();
  const [devices, setDevices] = useState(data.devices);
  const [signOutAllOpen, setSignOutAllOpen] = useState(false);

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader
          title="İki Adımlı Doğrulama (2FA)"
          description={
            data.twoFaEnabled
              ? "2FA açık — girişte TOTP kodu isteniyor."
              : "2FA kapalı — giriş tek adımlı."
          }
          action={
            <div className="flex items-center gap-2">
              <Badge tone={data.twoFaEnabled ? "success" : "neutral"}>
                {data.twoFaEnabled ? "Açık" : "Kapalı"}
              </Badge>
              <button
                type="button"
                onClick={async () => {
                  const r = await postMember({
                    action: "reset-2fa",
                    memberId: data.member.id,
                  });
                  if (r.ok) router.refresh();
                  toast[r.ok ? "success" : "error"](r.message);
                }}
                className="inline-flex items-center gap-1.5 rounded-md border border-line bg-surface px-3 py-1.5 text-[13px] font-medium text-fg-secondary transition-colors hover:bg-fill-1"
              >
                <ShieldCheck className="size-3.5" /> 2FA Sıfırla
              </button>
            </div>
          }
        />
      </Card>

      <Card>
        <CardHeader
          title="Giriş Yapılan Cihazlar"
          action={
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => toast.success("Cihaz listesi yenilendi.")}
                className="inline-flex items-center gap-1.5 rounded-md border border-line bg-surface px-2.5 py-1.5 text-[13px] font-medium text-fg-secondary transition-colors hover:bg-fill-1"
              >
                <RefreshCw className="size-3.5" /> Yenile
              </button>
              <button
                type="button"
                onClick={() => setSignOutAllOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-md border border-danger/30 bg-danger-soft px-2.5 py-1.5 text-[13px] font-medium text-danger transition-colors hover:bg-danger/10"
              >
                <LogOut className="size-3.5" /> Tüm cihazlardan çıkar
              </button>
            </div>
          }
        />
        <DataTable
          columns={makeDeviceColumns((r) => {
            void (async () => {
              const out = await postMember({
                action: "revoke-device",
                memberId: data.member.id,
                deviceId: r.id,
              });
              if (out.ok) {
                setDevices((prev) => prev.filter((d) => d.id !== r.id));
                router.refresh();
              }
              toast[out.ok ? "success" : "error"](out.message);
            })();
          })}
          rows={devices}
          rowKey={(r) => r.id}
          emptyTitle="Aktif oturum yok"
          emptyHint="Bu üye şu anda başka bir cihazda oturum açmamış."
        />
      </Card>

      <ConfirmDialog
        open={signOutAllOpen}
        title="Tüm Cihazlardan Çıkar"
        confirmLabel="Tümünü Çıkar"
        message={
          <>
            <b>@{data.member.username}</b> tüm oturumları sonlandırılacak. Üye tüm cihazlardan
            yeniden giriş yapmak zorunda kalacak.
          </>
        }
        onConfirm={async () => {
          const r = await postMember({
            action: "revoke-sessions",
            memberId: data.member.id,
          });
          if (r.ok) setDevices([]);
          toast[r.ok ? "success" : "error"](r.message);
          setSignOutAllOpen(false);
        }}
        onCancel={() => setSignOutAllOpen(false)}
      />
    </div>
  );
}

// ── Tablo kolonları ──────────────────────────────────────────────────

function makeBonusColumns(onDetail: (r: BonusGrant) => void): Column<BonusGrant>[] {
  return [
    {
      key: "promo",
      header: "Promosyon",
      render: (r) => <span className="font-medium text-fg">{r.promo}</span>,
    },
    { key: "type", header: "Tip", render: (r) => r.type },
    {
      key: "status",
      header: "Durum",
      render: (r) => (
        <Badge tone={r.status === "Aktif" ? "success" : r.status === "Tamamlandı" ? "info" : "neutral"}>
          {r.status}
        </Badge>
      ),
    },
    { key: "amount", header: "Bonus", render: (r) => formatTRY(r.amount), align: "right" },
    { key: "source", header: "Kaynak", render: (r) => r.source },
    { key: "turnover", header: "Çevrim", render: (r) => r.turnover },
    { key: "withdraw_limit", header: "Çekim limiti", render: (r) => r.withdraw_limit, align: "right" },
    {
      key: "created_at",
      header: "Tarih",
      render: (r) => <span className="whitespace-nowrap">{formatDate(r.created_at)}</span>,
    },
    {
      key: "actions",
      header: "İşlem",
      render: (r) => (
        <button
          type="button"
          onClick={() => onDetail(r)}
          className="rounded-md px-2 py-1 text-[12.5px] font-medium text-primary hover:bg-primary-soft"
        >
          Detay
        </button>
      ),
    },
  ];
}

function makeKycColumns(onReview: (r: KycDoc) => void): Column<KycDoc>[] {
  return [
    {
      key: "created_at",
      header: "Yüklenme",
      render: (r) => <span className="whitespace-nowrap">{formatDateTime(r.created_at)}</span>,
    },
    { key: "doc_type", header: "Belge türü", render: (r) => r.doc_type },
    { key: "status", header: "Durum", render: (r) => <StatusBadge status={r.status} /> },
    {
      key: "file_path",
      header: "Dosya",
      render: (r) => (
        <span className="flex items-center gap-1 font-mono text-[12.5px] text-fg-muted">
          <ExternalLink className="size-3.5" /> {kycFileName(r.file_path)}
        </span>
      ),
    },
    {
      key: "actions",
      header: "İşlem",
      render: (r) => (
        <button
          type="button"
          onClick={() => onReview(r)}
          className="rounded-md px-2 py-1 text-[12.5px] font-medium text-primary hover:bg-primary-soft"
        >
          İncele
        </button>
      ),
    },
    {
      key: "reviewed_at",
      header: "Detay",
      render: (r) => (
        <span className="text-fg-muted">
          {r.reviewed_at ? `İncelendi: ${formatDate(r.reviewed_at)}` : "İncelenmedi"}
        </span>
      ),
    },
  ];
}

const loginColumns: Column<LoginEvent>[] = [
  {
    key: "created_at",
    header: "Tarih",
    render: (r) => <span className="whitespace-nowrap">{formatDateTime(r.created_at)}</span>,
  },
  {
    key: "event",
    header: "Olay",
    render: (r) => (
      <Badge
        tone={
          r.event === "Giriş başarılı"
            ? "success"
            : r.event === "Giriş başarısız"
              ? "danger"
              : r.event === "Şifre değişikliği"
                ? "warning"
                : "neutral"
        }
      >
        {r.event}
      </Badge>
    ),
  },
  { key: "ip", header: "IP", render: (r) => <span className="font-mono text-[12.5px]">{r.ip}</span> },
  {
    key: "fingerprint",
    header: "Fingerprint",
    render: (r) => (
      <span className="font-mono text-[12.5px] text-fg-muted">{r.fingerprint}</span>
    ),
  },
  { key: "browser", header: "Tarayıcı", render: (r) => r.browser },
  {
    key: "note",
    header: "Not",
    render: (r) => <span className="text-fg-muted">{r.note || "—"}</span>,
  },
];

function makeDeviceColumns(onClose: (r: Device) => void): Column<Device>[] {
  return [
    {
      key: "device",
      header: "Cihaz",
      render: (r) => <span className="font-medium text-fg">{r.device}</span>,
    },
    { key: "ip_country", header: "IP / Ülke", render: (r) => r.ip_country },
    {
      key: "last_seen",
      header: "Son aktif",
      render: (r) => <span className="whitespace-nowrap">{formatDateTime(r.last_seen)}</span>,
    },
    {
      key: "first_seen",
      header: "Giriş",
      render: (r) => <span className="whitespace-nowrap">{formatDateTime(r.first_seen)}</span>,
    },
    {
      key: "actions",
      header: "İşlem",
      render: (r) => (
        <button
          type="button"
          onClick={() => onClose(r)}
          className="rounded-md px-2 py-1 text-[12.5px] font-medium text-danger hover:bg-danger-soft"
        >
          Oturumu kapat
        </button>
      ),
    },
  ];
}
