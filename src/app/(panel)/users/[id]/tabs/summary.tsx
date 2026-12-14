"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  Coins,
  RefreshCw,
  UserCog,
  KeyRound,
  Trash2,
  ShieldOff,
  ShieldCheck,
  Pencil,
  StickyNote,
  Mail,
  Bell,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardHeader, Stat } from "@/components/ui/card";
import { DataTable, type Column } from "@/components/ui/data-table";
import { ConfirmDialog } from "@/components/ui/modal";
import { FormModal, validateFields, type FieldDef } from "@/components/ui/form-modal";
import { useToast } from "@/components/ui/toast";
import { formatDate, formatDateTime, formatTRY } from "@/lib/format";
import type { MemberDetailResult } from "@/lib/data/member-detail";

type Data = MemberDetailResult;

type FormKind = "balance" | "note" | "profile" | "partner" | "bonus" | "mail" | "push";

const FORM_TITLES: Record<FormKind, string> = {
  balance: "Bakiye Düzelt",
  note: "Not Ekle",
  profile: "Profili Düzenle",
  partner: "Ortağı Değiştir",
  bonus: "Ekstra Bonus Ekle",
  mail: "Üyeye E-posta Gönder",
  push: "Üyeye Bildirim Gönder",
};

function buildFields(kind: FormKind): FieldDef[] {
  switch (kind) {
    case "balance":
      return [
        {
          name: "amount",
          label: "Tutar (₺)",
          type: "number",
          required: true,
          hint: "Eksi değer bakiyeden düşer.",
        },
        { name: "note", label: "Sebep", type: "textarea", required: true, placeholder: "Düzeltme gerekçesi…" },
      ];
    case "note":
      return [
        {
          name: "note",
          label: "Not",
          type: "textarea",
          required: true,
          placeholder: "Operatör notu…",
          validate: (v) => (v.trim().length >= 5 ? null : "Not en az 5 karakter olmalıdır."),
        },
      ];
    case "profile":
      return [
        { name: "first_name", label: "Ad", required: true },
        { name: "last_name", label: "Soyad", required: true },
        { name: "email", label: "E-posta", type: "email", required: true },
        { name: "phone", label: "Telefon", placeholder: "5XX XXX XX XX" },
      ];
    case "partner":
      return [
        {
          name: "username",
          label: "Ortak kullanıcı adı",
          required: true,
          placeholder: "ornek_ortak",
          hint: "Kayıtlı bir affiliate ortağı girin.",
        },
      ];
    case "bonus":
      return [
        { name: "amount", label: "Tutar (₺)", type: "number", required: true, min: 1 },
        { name: "reason", label: "Gerekçe", type: "textarea", required: true, placeholder: "Kampanya / telafi…" },
      ];
    case "mail":
      return [
        { name: "subject", label: "Konu", required: true, placeholder: "Örn: Bonusunuz hazır!" },
        { name: "message", label: "Mesaj", type: "textarea", required: true, placeholder: "E-posta gövdesi…" },
      ];
    case "push":
      return [
        {
          name: "message",
          label: "Mesaj",
          type: "textarea",
          required: true,
          placeholder: "Bildirim metni…",
          validate: (v) => (v.trim().length >= 10 ? null : "Mesaj en az 10 karakter olmalıdır."),
        },
      ];
  }
}

/** Sekme 1 — Özet */
export function SummaryTab({ data }: { data: Data }) {
  const m = data.member;
  const f = data.financial;
  const s = data.stats;
  const toast = useToast();
  const router = useRouter();

  /** Üye aksiyonlarını /api/admin/members üzerinden gerçek yazar. */
  const postMembers = async (payload: Record<string, unknown>, fallback: string) => {
    try {
      const res = await fetch("/api/admin/members", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ memberId: m.id, ...payload }),
      });
      const out = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        error?: string;
        message?: string;
      };
      if (!res.ok || out.error) {
        toast.error(out.error ?? "İşlem başarısız.");
        return;
      }
      toast.success(out.message ?? fallback);
      router.refresh();
    } catch {
      toast.error("İşlem sırasında hata oluştu.");
    }
  };

  const [formKind, setFormKind] = useState<FormKind | null>(null);
  const [form, setForm] = useState<Record<string, string>>({});
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [pendingAction, setPendingAction] = useState<string | null>(null);

  const openForm = (kind: FormKind) => {
    const defaults: Record<string, string> = {
      balance: { amount: "", note: "" },
      note: { note: "" },
      profile: {
        first_name: m.first_name ?? "",
        last_name: m.last_name ?? "",
        email: m.email ?? "",
        phone: m.phone ?? "",
      },
      partner: { username: m.referrer ?? "" },
      bonus: { amount: "", reason: "" },
      mail: { subject: "", message: "" },
      push: { message: "" },
    }[kind];
    setForm(defaults);
    setErrors({});
    setFormKind(kind);
  };

  const submitForm = async () => {
    if (!formKind) return;
    const errs = validateFields(buildFields(formKind), form);
    setErrors(errs);
    if (Object.keys(errs).length > 0) return;

    const payloads: Record<FormKind, Record<string, unknown>> = {
      balance: { action: "adjust-balance", amount: Number(form.amount), note: form.note },
      note: { action: "note", note: form.note },
      profile: {
        action: "profile",
        first_name: form.first_name,
        last_name: form.last_name,
        email: form.email,
        phone: form.phone,
      },
      partner: { action: "partner", username: (form.username ?? "").replace(/^@/, "") },
      bonus: { action: "bonus", amount: Number(form.amount), reason: form.reason },
      mail: { action: "mail", subject: form.subject, message: form.message },
      push: { action: "push", message: form.message },
    };
    await postMembers(payloads[formKind], "İşlem tamamlandı.");
    setFormKind(null);
  };

  const confirmAction = async () => {
    if (!pendingAction) return;
    await postMembers({ action: pendingAction }, "İşlem tamamlandı.");
    setPendingAction(null);
  };

  const runQuick = (action: string) => {
    if (action === "balance") return openForm("balance");
    if (action === "note") return openForm("note");
    if (action === "profile") return openForm("profile");
    if (action === "reset-password") {
      void postMembers({ action: "reset-password" }, "Şifre sıfırlama kodu üretildi.");
      return;
    }
    setPendingAction(action);
  };

  return (
    <div className="space-y-4">
      {/* Hesap özeti */}
      <div className="grid gap-3 sm:grid-cols-2">
        <Stat label="Cüzdan bakiyesi" value={formatTRY(m.balance)} />
        <Stat label="Bonus bakiyesi" value={formatTRY(f.bonus)} />
      </div>

      {/* Deneme Bonusu */}
      <Card>
        <CardHeader
          title="Deneme Bonusu"
          description="bonus.heraklesbet.com · canlı · ana bakiyeden ayrı (Herakles Bonanza, Herakles Olympus, Herakles Big Bass)"
          action={
            <button
              type="button"
              onClick={() => toast.success("Deneme bonusu durumu yeniden sorgulandı.")}
              className="inline-flex items-center gap-1.5 rounded-md border border-line bg-surface px-2.5 py-1.5 text-[13px] font-medium text-fg-secondary transition-colors hover:bg-fill-1"
            >
              <RefreshCw className="size-3.5" /> Yenile
            </button>
          }
        />
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone={data.trialBonus.status === "claimed" ? "success" : "neutral"}>
            {data.trialBonus.status === "claimed" ? "Alındı" : "Alınmadı"}
          </Badge>
          <a href="#" className="text-[13px] font-medium text-primary hover:underline">
            Deneme Bonusu Paneli
          </a>
          <span className="text-fg-faint">·</span>
          <a href="#" className="text-[13px] font-medium text-primary hover:underline">
            Oyuncu lobisi
          </a>
        </div>

        <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Field label="Durum" value={data.trialBonus.status === "claimed" ? "Alındı" : "Alınmadı"} />
          <Field label="Tanımlanan" value={formatTRY(data.trialBonus.defined)} />
          <Field label="Güncel deneme bakiyesi" value={formatTRY(data.trialBonus.balance)} />
          <Field
            label="Alınma tarihi"
            value={data.trialBonus.claimed_at ? formatDateTime(data.trialBonus.claimed_at) : "—"}
          />
        </div>

        <div className="mt-4 flex items-center justify-between border-t border-line pt-3">
          <span className="text-[13px] font-medium text-fg-secondary">
            Ekstra bonus denetim kaydı ({data.extraBonusLogs.length})
          </span>
          <button
            type="button"
            onClick={() => openForm("bonus")}
            className="rounded-md bg-primary px-3 py-1.5 text-[13px] font-medium text-primary-fg transition-colors hover:bg-primary-hover"
          >
            Ekstra bonus ekle
          </button>
        </div>

        <div className="mt-3">
          <DataTable
            columns={extraLogColumns}
            rows={data.extraBonusLogs}
            rowKey={(r) => r.id}
            emptyTitle="Ekstra bonus denetim kaydı yok"
            emptyHint="Bu üyeye operatör tarafından ekstra bonus eklenmedi."
          />
        </div>
      </Card>

      {/* Finansal özet */}
      <Card>
        <CardHeader title="Finansal özet" />
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Field label="Toplam yatırım" value={formatTRY(f.deposit)} strong />
          <Field label="Toplam çekim" value={formatTRY(f.withdrawal)} strong />
          <Field label="Toplam bonus" value={formatTRY(f.bonus)} strong />
          <Field label="Düzeltme (+)" value={formatTRY(f.correctionPlus)} strong />
          <Field label="Düzeltme (−)" value={formatTRY(f.correctionMinus)} strong />
          <Field label="Toplam çevrim" value={formatTRY(f.turnover)} strong />
          <Field label="Oyun kazancı" value={formatTRY(f.gameWin)} strong />
          <Field label="Net (üye kârda)" value={formatTRY(f.net)} strong />
        </div>
      </Card>

      {/* Hızlı işlemler */}
      <Card>
        <CardHeader title="Hızlı işlemler" />
        <div className="flex flex-wrap gap-2">
          <QuickAction icon={Coins} label="Bakiye düzelt" onClick={() => runQuick("balance")} />
          <QuickAction icon={ShieldOff} label="Askıya al" onClick={() => runQuick("suspend")} />
          <QuickAction icon={Trash2} label="Üyeliği sil" danger onClick={() => runQuick("delete")} />
          <QuickAction icon={KeyRound} label="Şifre sıfırla" onClick={() => runQuick("reset-password")} />
          <QuickAction icon={UserCog} label="Yönetici yap" disabled />
          <QuickAction icon={ShieldCheck} label="Doğrulamayı kaldır" onClick={() => runQuick("unverify")} />
          <QuickAction icon={Pencil} label="Profili düzenle" onClick={() => runQuick("profile")} />
          <QuickAction icon={StickyNote} label="Not ekle" onClick={() => runQuick("note")} />
        </div>
      </Card>

      {/* Hesap kısıtları */}
      <RestrictionsCard data={data} />

      {/* İstatistik kartları */}
      <div className="grid gap-3 grid-cols-2 sm:grid-cols-3 lg:grid-cols-7">
        <Stat label="Yatırım" value={formatTRY(s.deposit)} />
        <Stat label="Bahis Hacmi" value={formatTRY(s.turnover)} />
        <Stat label="Kazanç" value={formatTRY(s.win)} />
        <Stat
          label="Net (Player)"
          value={formatTRY(s.netPlayer)}
          delta={s.netPlayer > 0 ? "+pozitif" : s.netPlayer < 0 ? "-negatif" : undefined}
        />
        <Stat label="Bonus" value={formatTRY(s.bonus)} />
        <Stat label="Spor Bahisi" value={`${s.sportBets} adet`} />
        <Stat label="Casino Turu" value={`${s.casinoRounds} adet`} />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        {/* Hesap bilgileri */}
        <Card>
          <CardHeader title="Hesap bilgileri" />
          <dl className="space-y-2 text-[13px]">
            <InfoRow label="Kullanıcı Adı" value={`@${m.username}`} />
            <InfoRow label="Kayıt Tarihi" value={formatDateTime(m.created_at)} />
            <InfoRow label="Kayıt IP" value={m.register_ip ?? "—"} mono />
            <InfoRow label="Son IP" value={m.last_ip ?? "—"} mono />
            <InfoRow
              label="Son Giriş"
              value={m.last_login_at ? formatDateTime(m.last_login_at) : "—"}
            />
            <InfoRow label="Son Fingerprint" value={m.fingerprint ?? "—"} mono />
            <InfoRow label="Son Güncelleme" value={formatDateTime(m.updated_at)} />
            <InfoRow label="Nexus Kod" value={m.nexus_code} mono />
            <InfoRow label="Nexus Oyuncu" value={m.username} mono />
          </dl>
        </Card>

        {/* Profil bilgileri */}
        <Card>
          <CardHeader
            title="Profil bilgileri"
            action={
              <button
                type="button"
                onClick={() => openForm("profile")}
                className="rounded-md border border-line bg-surface px-2.5 py-1.5 text-[13px] font-medium text-fg-secondary transition-colors hover:bg-fill-1"
              >
                Düzenle
              </button>
            }
          />
          <dl className="space-y-2 text-[13px]">
            <InfoRow label="Ad" value={m.first_name ?? "—"} />
            <InfoRow label="Soyad" value={m.last_name ?? "—"} />
            <div className="flex items-baseline justify-between gap-3">
              <dt className="shrink-0 text-fg-muted">E-posta</dt>
              <dd className="flex items-center gap-1.5 truncate text-right font-medium text-fg-secondary">
                {m.email ?? "—"}
                {m.email_verified && <Badge tone="success">doğrulandı</Badge>}
              </dd>
            </div>
            <InfoRow label="Telefon" value={m.phone ? `+90 ${m.phone}` : "—"} />
            <InfoRow label="TCKN" value={m.tckn ?? "—"} mono />
            <InfoRow
              label="Doğum tarihi"
              value={m.birth_date ? formatDate(m.birth_date) : "—"}
            />
            <InfoRow label="Adres" value={m.address ?? "—"} />
            <InfoRow label="Affiliate kaynağı" value={m.affiliate_source ?? "—"} />
          </dl>
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        {/* Üye etiketleri */}
        <TagsCard data={data} />

        {/* Geldiği ortak */}
        <Card>
          <CardHeader
            title="Geldiği ortak"
            action={
              <button
                type="button"
                onClick={() => openForm("partner")}
                className="rounded-md border border-line bg-surface px-2.5 py-1.5 text-[13px] font-medium text-fg-secondary transition-colors hover:bg-fill-1"
              >
                Ortağı değiştir
              </button>
            }
          />
          <div className="rounded-lg bg-fill-1 p-3 text-[13px] text-fg-muted">
            {m.referrer ? (
              <span className="font-medium text-fg-secondary">@{m.referrer}</span>
            ) : (
              "Üye doğrudan kaydoldu (ortak bağlantısı yok)."
            )}
          </div>
          <div className="mt-4 border-t border-line pt-3">
            <div className="mb-2 text-[13px] font-medium text-fg-secondary">İletişim</div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => openForm("mail")}
                className="inline-flex items-center gap-1.5 rounded-md border border-line bg-surface px-3 py-1.5 text-[13px] font-medium text-fg-secondary transition-colors hover:bg-fill-1"
              >
                <Mail className="size-3.5" /> Üyeye mail gönder
              </button>
              <button
                type="button"
                onClick={() => openForm("push")}
                className="inline-flex items-center gap-1.5 rounded-md border border-line bg-surface px-3 py-1.5 text-[13px] font-medium text-fg-secondary transition-colors hover:bg-fill-1"
              >
                <Bell className="size-3.5" /> Üyeye bildirim gönder
              </button>
            </div>
          </div>
        </Card>
      </div>

      <FormModal
        open={formKind !== null}
        title={formKind ? FORM_TITLES[formKind] : ""}
        description={`Hedef: @${m.username}`}
        fields={formKind ? buildFields(formKind) : []}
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
        onClose={() => setFormKind(null)}
        onSubmit={submitForm}
        submitLabel="Kaydet"
      />

      <ConfirmDialog
        open={pendingAction !== null}
        title={
          pendingAction === "suspend"
            ? "Üyeliği Askıya Al"
            : pendingAction === "delete"
              ? "Üyeliği Sil"
              : "Doğrulamayı Kaldır"
        }
        message={
          <>
            <b>@{m.username}</b> için bu işlem uygulanacak.{" "}
            {pendingAction === "delete"
              ? "Üye artık giriş yapamaz; tüm erişimleri kaldırılır."
              : pendingAction === "suspend"
                ? "Üye geçici olarak hesabına erişemez."
                : "KYC durumu sıfırlanır; üye yeniden belge göndermek zorunda kalır."}{" "}
            Bu işlem geri alınamaz.
          </>
        }
        confirmLabel="Uygula"
        onConfirm={confirmAction}
        onCancel={() => setPendingAction(null)}
      />
    </div>
  );
}

function RestrictionsCard({ data }: { data: Data }) {
  const [state, setState] = useState<Record<string, boolean>>(
    Object.fromEntries(data.restrictions.map((r) => [r.key, r.enabled])),
  );
  const [saved, setSaved] = useState(true);
  const activeCount = Object.values(state).filter(Boolean).length;

  return (
    <Card>
      <CardHeader
        title="Hesap kısıtları"
        description={
          activeCount === 0 ? "Kısıt yok" : `${activeCount} kısıt etkin — kayıt gerekli`
        }
        action={
          <button
            type="button"
            disabled={saved}
            onClick={() => setSaved(true)}
            className={`rounded-md px-3 py-1.5 text-[13px] font-medium transition-colors ${
              saved
                ? "bg-primary text-primary-fg opacity-50"
                : "bg-primary text-primary-fg hover:bg-primary-hover"
            }`}
          >
            Kısıtları kaydet
          </button>
        }
      />
      <div className="divide-y divide-line">
        {data.restrictions.map((r) => (
          <div key={r.key} className="flex items-center justify-between gap-4 py-3">
            <div className="min-w-0">
              <div className="text-[13.5px] font-medium text-fg">{r.label}</div>
              <div className="text-[12.5px] text-fg-muted">{r.hint}</div>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={state[r.key]}
              aria-label={r.label}
              onClick={() => {
                setState((s) => ({ ...s, [r.key]: !s[r.key] }));
                setSaved(false);
              }}
              className={`relative h-6 w-11 shrink-0 rounded-full transition-colors ${
                state[r.key] ? "bg-danger" : "bg-line-strong"
              }`}
            >
              <span
                className={`absolute top-0.5 size-5 rounded-full bg-white shadow transition-all ${
                  state[r.key] ? "left-[22px]" : "left-0.5"
                }`}
              />
            </button>
          </div>
        ))}
      </div>
    </Card>
  );
}

// ── Üye etiketleri ───────────────────────────────────────────────────

function TagsCard({ data }: { data: Data }) {
  const all = data.tags;
  const [selected, setSelected] = useState<string[]>([all[0]].filter(Boolean) as string[]);
  const [saved, setSaved] = useState(true);

  const toggle = (t: string) => {
    setSelected((s) => (s.includes(t) ? s.filter((x) => x !== t) : [...s, t]));
    setSaved(false);
  };

  return (
    <Card>
      <CardHeader
        title="Üye etiketleri"
        action={
          <button
            type="button"
            disabled={saved}
            onClick={() => setSaved(true)}
            className={`rounded-md px-3 py-1.5 text-[13px] font-medium transition-colors ${
              saved
                ? "bg-primary text-primary-fg opacity-50"
                : "bg-primary text-primary-fg hover:bg-primary-hover"
            }`}
          >
            Etiketleri kaydet
          </button>
        }
      />
      <div className="grid gap-2 sm:grid-cols-2">
        {all.map((t) => (
          <label
            key={t}
            className="flex cursor-pointer items-center gap-2.5 rounded-lg border border-line bg-surface-2 px-3 py-2.5 text-[13.5px] text-fg-secondary"
          >
            <input
              type="checkbox"
              checked={selected.includes(t)}
              onChange={() => toggle(t)}
              className="size-4 accent-[var(--primary,#007f4a)]"
            />
            {t}
          </label>
        ))}
      </div>
    </Card>
  );
}

// ── Ortak parçalar ───────────────────────────────────────────────────

function Field({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <div className="rounded-lg bg-fill-1 p-3">
      <div className="text-[12.5px] text-fg-muted">{label}</div>
      <div
        className={`mt-1 ${strong ? "text-[15px] font-semibold" : "text-[14px] font-medium"} text-fg`}
      >
        {value}
      </div>
    </div>
  );
}

function InfoRow({
  label,
  value,
  mono,
}: {
  label: string;
  value: string;
  mono?: boolean;
}) {
  return (
    <div className="flex items-baseline justify-between gap-3">
      <dt className="shrink-0 text-fg-muted">{label}</dt>
      <dd
        className={`truncate text-right font-medium text-fg-secondary ${
          mono ? "font-mono text-[12.5px]" : ""
        }`}
      >
        {value}
      </dd>
    </div>
  );
}

function QuickAction({
  icon: Icon,
  label,
  danger,
  disabled,
  onClick,
}: {
  icon: typeof Coins;
  label: string;
  danger?: boolean;
  disabled?: boolean;
  onClick?: () => void;
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className={`inline-flex items-center gap-1.5 rounded-md border px-3 py-2 text-[13px] font-medium transition-colors ${
        disabled
          ? "cursor-not-allowed border-line bg-fill-2 text-fg-faint"
          : danger
            ? "border-danger/30 bg-danger-soft text-danger hover:bg-danger/10"
            : "border-line bg-surface text-fg-secondary hover:bg-fill-1"
      }`}
    >
      <Icon className="size-3.5" />
      {label}
    </button>
  );
}

const extraLogColumns: Column<MemberDetailResult["extraBonusLogs"][number]>[] = [
  {
    key: "created_at",
    header: "Tarih",
    render: (r) => <span className="whitespace-nowrap">{formatDateTime(r.created_at)}</span>,
  },
  { key: "amount", header: "Eklenen", render: (r) => formatTRY(r.amount), align: "right" },
  {
    key: "balance",
    header: "Bakiye (önce → sonra)",
    render: (r) => (
      <span className="whitespace-nowrap">
        {formatTRY(r.balance_before)} → {formatTRY(r.balance_after)}
      </span>
    ),
    align: "right",
  },
  { key: "by", header: "Yetkili", render: (r) => r.by },
  {
    key: "note",
    header: "Not",
    render: (r) => <span className="text-fg-muted">{r.note || "—"}</span>,
  },
];
