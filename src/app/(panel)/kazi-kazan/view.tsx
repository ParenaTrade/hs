"use client";

import { useState } from "react";
import { Gift, Plus, Ticket, Trash2 } from "lucide-react";
import { PageHeader } from "@/components/ui/page-header";
import { Badge } from "@/components/ui/badge";
import { Stat } from "@/components/ui/card";
import { SettingsCard, Field, TextInput, Toggle, Select, SaveBar } from "@/components/ui/settings";
import { FormModal, validateFields, type FieldDef } from "@/components/ui/form-modal";
import { ConfirmDialog } from "@/components/ui/modal";
import { useToast } from "@/components/ui/toast";

interface Prize {
  id: string;
  key: string;
  label: string;
  amount: number;
  weight: number;
  color: string;
  grand: boolean;
  active: boolean;
  order: number;
  win_pct: number;
}

const PRIZES: Prize[] = [
  { id: "p1", key: "JACKPOT", label: "Grand Ödül", amount: 500000, weight: 1, color: "#fbc823", grand: true, active: true, order: 10, win_pct: 0.01 },
  { id: "p2", key: "BIG", label: "Büyük Ödül", amount: 25000, weight: 5, color: "#1fe1ff", grand: false, active: true, order: 20, win_pct: 0.05 },
  { id: "p3", key: "MID", label: "Orta Ödül", amount: 5000, weight: 20, color: "#6adca5", grand: false, active: true, order: 30, win_pct: 0.2 },
  { id: "p4", key: "SMALL", label: "Küçük Ödül", amount: 500, weight: 40, color: "#a78bfa", grand: false, active: true, order: 40, win_pct: 0.4 },
  { id: "p5", key: "TRY", label: "Tekrar Dene", amount: 0, weight: 34, color: "#959595", grand: false, active: true, order: 50, win_pct: 34 },
];

const TICKETS = [
  { id: "t1", code: "KZ-8841201", member: "@kral34", prize: "Orta Ödül", amount: 5000, status: "Kazandı", created: "07.12.2026 14:22" },
  { id: "t2", code: "KZ-8841202", member: "@aslan06", prize: "Tekrar Dene", amount: 0, status: "Kaybetti", created: "07.12.2026 14:18" },
  { id: "t3", code: "KZ-8841203", member: "@prenses", prize: "Küçük Ödül", amount: 500, status: "Kazandı", created: "07.12.2026 14:05" },
  { id: "t4", code: "KZ-8841204", member: "@shooter55", prize: "Tekrar Dene", amount: 0, status: "Kaybetti", created: "07.12.2026 13:57" },
];

const PRIZE_FIELDS: FieldDef[] = [
  {
    name: "key",
    label: "Anahtar",
    required: true,
    placeholder: "ör. MEGA",
    hint: "Büyük harf ve rakam.",
    validate: (v) => (/^[A-Z0-9_]{2,}$/.test(v) ? null : "Sadece büyük harf, rakam ve alt çizgi."),
  },
  { name: "label", label: "Etiket", required: true, placeholder: "ör. Mega Ödül" },
  { name: "amount", label: "Tutar (₺)", type: "number", required: true, min: 0 },
  { name: "weight", label: "Ağırlık", type: "number", required: true, min: 0, max: 100 },
  {
    name: "color",
    label: "Renk (hex)",
    required: true,
    placeholder: "#1fe1ff",
    validate: (v) => (/^#[0-9a-fA-F]{6}$/.test(v) ? null : "Hex formatında girin (ör. #1fe1ff)."),
  },
  { name: "order", label: "Sıra", type: "number", required: true, min: 0 },
  {
    name: "grand",
    label: "Grand ödül",
    type: "select",
    required: true,
    options: [
      { value: "on", label: "Evet" },
      { value: "off", label: "Hayır" },
    ],
  },
];

export function KaziKazanView() {
  const toast = useToast();
  const [enabled, setEnabled] = useState(true);
  const [ticketPrice, setTicketPrice] = useState("100");
  const [dailyLimit, setDailyLimit] = useState("10");
  const [prizes, setPrizes] = useState(PRIZES);
  const [member, setMember] = useState("");
  const [prizeKey, setPrizeKey] = useState("SMALL");

  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Prize | null>(null);
  const [form, setForm] = useState<Record<string, string>>({});
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [pendingDelete, setPendingDelete] = useState<Prize | null>(null);

  const openForm = (row?: Prize) => {
    setErrors({});
    if (row) {
      setEditing(row);
      setForm({
        key: row.key,
        label: row.label,
        amount: String(row.amount),
        weight: String(row.weight),
        color: row.color,
        order: String(row.order),
        grand: row.grand ? "on" : "off",
      });
    } else {
      setEditing(null);
      setForm({
        key: "",
        label: "",
        amount: "1000",
        weight: "10",
        color: "#1fe1ff",
        order: String((prizes.at(-1)?.order ?? 0) + 10),
        grand: "off",
      });
    }
    setOpen(true);
  };

  const submit = () => {
    const errs = validateFields(PRIZE_FIELDS, form);
    if (form.key && prizes.some((p) => p.key === form.key && p.id !== editing?.id)) {
      errs.key = "Bu anahtar zaten kullanılıyor.";
    }
    setErrors(errs);
    if (Object.keys(errs).length > 0) return;

    const next: Prize = {
      id: editing?.id ?? `prize-${Date.now()}`,
      key: form.key,
      label: form.label,
      amount: Number(form.amount),
      weight: Number(form.weight),
      color: form.color,
      grand: form.grand === "on",
      active: editing?.active ?? true,
      order: Number(form.order),
      win_pct: editing?.win_pct ?? 0,
    };

    setPrizes((prev) => {
      const exists = prev.some((p) => p.id === next.id);
      const list = exists ? prev.map((p) => (p.id === next.id ? next : p)) : [...prev, next];
      return [...list].sort((a, b) => a.order - b.order);
    });
    toast.success(editing ? `“${next.label}” güncellendi.` : `“${next.label}” ödülü eklendi.`);
    setOpen(false);
    setEditing(null);
  };

  const confirmDelete = () => {
    if (!pendingDelete) return;
    setPrizes((prev) => prev.filter((p) => p.id !== pendingDelete.id));
    toast.success(`“${pendingDelete.label}” ödülü silindi.`);
    setPendingDelete(null);
  };

  const togglePrize = (id: string) =>
    setPrizes((prev) => prev.map((p) => (p.id === id ? { ...p, active: !p.active } : p)));

  return (
    <div className="space-y-4">
      <PageHeader
        icon={Gift}
        title="Kazı Kazan"
        count={prizes.length}
        countLabel="ödül"
        description="Genel ayarlar, ödül tablosu ve bilet yönetimi."
        action={
          <Badge tone={enabled ? "success" : "neutral"}>
            <span className={`mr-1.5 size-1.5 rounded-full ${enabled ? "bg-success" : "bg-fg-faint"}`} />
            {enabled ? "Aktif" : "Kapalı"}
          </Badge>
        }
      />

      <div className="grid gap-3 grid-cols-2 sm:grid-cols-4">
        <Stat label="Bilet fiyatı" value={`₺${ticketPrice}`} />
        <Stat label="Günlük limit" value={dailyLimit} />
        <Stat label="Aktif ödül" value={prizes.filter((p) => p.active).length} />
        <Stat label="Son bilet" value={TICKETS.length} />
      </div>

      <SettingsCard title="Genel Ayarlar" description="Kazı kazan modülünün genel davranışı.">
        <Toggle checked={enabled} onChange={setEnabled} label="Kazı kazan aktif" hint="Oyuncular promosyon sayfasından bilet alabilir." />
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Bilet fiyatı (TRY)">
            <TextInput value={ticketPrice} onChange={setTicketPrice} mono />
          </Field>
          <Field label="Oyuncu başına günlük limit">
            <TextInput value={dailyLimit} onChange={setDailyLimit} mono />
          </Field>
        </div>
      </SettingsCard>

      <SettingsCard
        title="Ödül Listesi"
        description="Ağırlıklar kazanma olasılığını belirler; toplam %100 olmalıdır."
        action={
          <button
            type="button"
            onClick={() => openForm()}
            className="inline-flex items-center gap-1.5 rounded-md bg-primary px-3 py-1.5 text-[13px] font-medium text-primary-fg transition-colors hover:bg-primary-hover"
          >
            <Plus className="size-3.5" /> Ödül Ekle
          </button>
        }
      >
        <div className="overflow-x-auto">
          <table className="w-full min-w-[960px] text-sm">
            <thead className="bg-sunken">
              <tr className="text-left text-[12.5px] text-fg-muted">
                <th className="px-3 py-2.5 font-medium">Anahtar</th>
                <th className="px-3 py-2.5 font-medium">Etiket</th>
                <th className="px-3 py-2.5 font-medium">Tutar</th>
                <th className="px-3 py-2.5 font-medium">Ağırlık</th>
                <th className="px-3 py-2.5 font-medium">Renk</th>
                <th className="px-3 py-2.5 font-medium">Grand</th>
                <th className="px-3 py-2.5 font-medium">Aktif</th>
                <th className="px-3 py-2.5 font-medium">Sıra</th>
                <th className="px-3 py-2.5 font-medium">Kazanma %</th>
                <th className="px-3 py-2.5 text-right font-medium">İşlem</th>
              </tr>
            </thead>
            <tbody>
              {prizes.map((p) => (
                <tr key={p.id} className="border-t border-line">
                  <td className="px-3 py-3 font-mono text-[12.5px] text-fg-secondary">{p.key}</td>
                  <td className="px-3 py-3 font-medium text-fg">{p.label}</td>
                  <td className="px-3 py-3 tabular-nums">{p.amount === 0 ? "—" : `₺${p.amount.toLocaleString("tr-TR")}`}</td>
                  <td className="px-3 py-3 tabular-nums">{p.weight}</td>
                  <td className="px-3 py-3">
                    <span className="flex items-center gap-1.5">
                      <span className="size-4 rounded" style={{ backgroundColor: p.color }} />
                      <span className="font-mono text-[11.5px] text-fg-muted">{p.color}</span>
                    </span>
                  </td>
                  <td className="px-3 py-3">{p.grand ? <Badge tone="warning">Grand</Badge> : <span className="text-fg-faint">—</span>}</td>
                  <td className="px-3 py-3">
                    <button
                      type="button"
                      role="switch"
                      aria-checked={p.active}
                      aria-label={`${p.label} aktif`}
                      onClick={() => togglePrize(p.id)}
                      className={`relative h-5 w-9 rounded-full transition-colors ${p.active ? "bg-primary" : "bg-fill-2"}`}
                    >
                      <span
                        className={`absolute top-0.5 size-4 rounded-full bg-white transition-all ${p.active ? "left-[18px]" : "left-0.5"}`}
                      />
                    </button>
                  </td>
                  <td className="px-3 py-3 tabular-nums text-fg-muted">{p.order}</td>
                  <td className="px-3 py-3 font-medium tabular-nums text-fg">%{p.win_pct}</td>
                  <td className="px-3 py-3 text-right">
                    <span className="flex items-center justify-end gap-1">
                      <button
                        type="button"
                        onClick={() => openForm(p)}
                        className="rounded-md px-2 py-1 text-[12.5px] font-medium text-primary hover:bg-primary-soft"
                      >
                        Düzenle
                      </button>
                      <button
                        type="button"
                        aria-label={`${p.label} sil`}
                        onClick={() => setPendingDelete(p)}
                        className="rounded-md p-1.5 text-fg-faint transition-colors hover:bg-danger-soft hover:text-danger"
                      >
                        <Trash2 className="size-3.5" />
                      </button>
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </SettingsCard>

      <SettingsCard title="Bilet Ver" description="Üyeye elle bilet tanımlayın.">
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Üye">
            <TextInput value={member} onChange={setMember} placeholder="@kullanici" />
          </Field>
          <Field label="Ödül">
            <Select
              value={prizeKey}
              onChange={setPrizeKey}
              options={prizes.map((p) => ({ value: p.key, label: `${p.label} (${p.key})` }))}
            />
          </Field>
          <div className="self-end">
            <button
              type="button"
              onClick={() => {
                const handle = member.trim().replace(/^@/, "");
                if (handle.length < 3) {
                  toast.error("Geçerli bir üye kullanıcı adı girin.");
                  return;
                }
                const prize = prizes.find((p) => p.key === prizeKey);
                toast.success(
                  `@${handle} üyesine “${prize?.label ?? prizeKey}” bilet verildi (demo).`,
                );
                setMember("");
              }}
              className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-lg bg-primary px-4 text-sm font-semibold text-primary-fg transition-colors hover:bg-primary-hover"
            >
              <Ticket className="size-4" /> Bilet Ver
            </button>
          </div>
        </div>
      </SettingsCard>

      <SettingsCard title="Son Biletler" description="En son oluşturulan kazı kazan biletleri.">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] text-sm">
            <thead className="bg-sunken">
              <tr className="text-left text-[12.5px] text-fg-muted">
                <th className="px-3 py-2.5 font-medium">Kod</th>
                <th className="px-3 py-2.5 font-medium">Üye</th>
                <th className="px-3 py-2.5 font-medium">Ödül</th>
                <th className="px-3 py-2.5 font-medium">Tutar</th>
                <th className="px-3 py-2.5 font-medium">Durum</th>
                <th className="px-3 py-2.5 font-medium">Tarih</th>
              </tr>
            </thead>
            <tbody>
              {TICKETS.map((t) => (
                <tr key={t.id} className="border-t border-line">
                  <td className="px-3 py-3 font-mono text-[12.5px] text-fg-secondary">{t.code}</td>
                  <td className="px-3 py-3 font-medium text-fg">{t.member}</td>
                  <td className="px-3 py-3">{t.prize}</td>
                  <td className="px-3 py-3 tabular-nums">{t.amount === 0 ? "—" : `₺${t.amount.toLocaleString("tr-TR")}`}</td>
                  <td className="px-3 py-3">
                    <Badge tone={t.status === "Kazandı" ? "success" : "neutral"}>{t.status}</Badge>
                  </td>
                  <td className="px-3 py-3 whitespace-nowrap text-[12.5px] text-fg-muted">{t.created}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </SettingsCard>

      <SaveBar note="Kaydedilmemiş değişiklikler var." />

      <FormModal
        open={open}
        title={editing ? "Ödülü Düzenle" : "Yeni Ödül Ekle"}
        description={
          editing
            ? `“${editing.label}” kaydını güncelleyin.`
            : "Kazı kazan tablosuna yeni bir ödül tanımlayın."
        }
        fields={PRIZE_FIELDS}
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
        onClose={() => {
          setOpen(false);
          setEditing(null);
        }}
        onSubmit={submit}
        submitLabel={editing ? "Kaydet" : "Ödül Ekle"}
      />

      <ConfirmDialog
        open={pendingDelete !== null}
        title="Ödülü Sil"
        message={
          pendingDelete ? (
            <>
              <b>{pendingDelete.label}</b> ({pendingDelete.key}) ödül tablosundan kaldırılacak. Bu işlem
              geri alınamaz.
            </>
          ) : null
        }
        confirmLabel="Sil"
        onConfirm={confirmDelete}
        onCancel={() => setPendingDelete(null)}
      />
    </div>
  );
}
