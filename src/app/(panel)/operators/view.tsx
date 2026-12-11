"use client";

import { useState } from "react";
import { ShieldUser, Filter, Plus, Trash2 } from "lucide-react";
import { PageHeader } from "@/components/ui/page-header";
import { FilterBar, FilterField, SearchInput, DateInput, SelectInput } from "@/components/ui/filter-bar";
import { Segment } from "@/components/ui/segment";
import { DataTable, type Column } from "@/components/ui/data-table";
import { Badge } from "@/components/ui/badge";
import { Stat } from "@/components/ui/card";
import { FormModal, validateFields, type FieldDef } from "@/components/ui/form-modal";
import { ConfirmDialog } from "@/components/ui/modal";
import { useToast } from "@/components/ui/toast";
import { useFilters } from "@/hooks/use-filters";
import { formatDate, formatDateTime } from "@/lib/format";
import type { OperatorQuery, OperatorResult, OperatorRow } from "@/lib/data/operators";

const DEFAULTS: Record<string, string> = {
  status: "all",
  role: "all",
  from: "",
  to: "",
  q: "",
  page: "1",
  size: "20",
};

const STATUS_TONES: Record<string, "success" | "neutral" | "danger"> = {
  Aktif: "success",
  Pasif: "neutral",
  "Askıya Alındı": "danger",
};

const STATUS_OPTIONS = ["Aktif", "Pasif", "Askıya Alındı"].map((v) => ({ value: v, label: v }));

/** Rol listesi sunucudan gelir; alan listesini buna göre kurarız. */
function buildFields(roles: string[]): FieldDef[] {
  return [
    { name: "full_name", label: "Ad Soyad", required: true, placeholder: "ör. Ayşe Yılmaz" },
    {
      name: "username",
      label: "Kullanıcı adı",
      required: true,
      placeholder: "ornek.kullanici",
      validate: (v) => (/^[a-z0-9._-]{3,}$/.test(v) ? null : "En az 3 karakter; küçük harf, nokta, tire."),
    },
    {
      name: "email",
      label: "E-posta",
      type: "email",
      required: true,
      placeholder: "ornek@heraklesbet.com",
    },
    { name: "role", label: "Rol", type: "select", required: true, options: roles.map((r) => ({ value: r, label: r })) },
    { name: "status", label: "Durum", type: "select", required: true, options: STATUS_OPTIONS },
    {
      name: "two_factor",
      label: "İki faktörlü doğrulama",
      type: "select",
      required: true,
      options: [
        { value: "on", label: "Açık" },
        { value: "off", label: "Kapalı" },
      ],
    },
    {
      name: "password",
      label: "Geçici parola",
      type: "password",
      required: true,
      hint: "İlk girişte değiştirilmesi zorunlu olacak.",
      validate: (v) => (v.length >= 8 ? null : "Parola en az 8 karakter olmalıdır."),
    },
  ];
}

export function OperatorsView({ query, result }: { query: OperatorQuery; result: OperatorResult }) {
  const { values, set, apply, reset, patch } = useFilters(DEFAULTS);
  const toast = useToast();

  const FIELDS = buildFields(result.roles);

  const [local, setLocal] = useState<OperatorRow[]>([]);
  const [removed, setRemoved] = useState<string[]>([]);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<OperatorRow | null>(null);
  const [form, setForm] = useState<Record<string, string>>({});
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [pendingDelete, setPendingDelete] = useState<OperatorRow | null>(null);

  const openForm = (row?: OperatorRow) => {
    setErrors({});
    if (row) {
      setEditing(row);
      setForm({
        full_name: row.full_name,
        username: row.username,
        email: row.email,
        role: row.role,
        status: row.status,
        two_factor: row.two_factor ? "on" : "off",
        password: "",
      });
    } else {
      setEditing(null);
      setForm({
        full_name: "",
        username: "",
        email: "",
        role: result.roles[0] ?? "",
        status: "Aktif",
        two_factor: "on",
        password: "",
      });
    }
    setOpen(true);
  };

  const submit = () => {
    const errs = validateFields(FIELDS, form);
    setErrors(errs);
    if (Object.keys(errs).length > 0) return;

    const next: OperatorRow = {
      id: editing?.id ?? `opr-local-${Date.now()}`,
      username: form.username,
      full_name: form.full_name,
      email: form.email,
      role: form.role,
      status: form.status as OperatorRow["status"],
      two_factor: form.two_factor === "on",
      last_login_at: editing?.last_login_at ?? null,
      last_ip: editing?.last_ip ?? null,
      created_at: editing?.created_at ?? new Date().toISOString().slice(0, 10),
      action_count_7d: editing?.action_count_7d ?? 0,
    };

    setLocal((prev) => {
      const exists = prev.some((r) => r.id === next.id);
      return exists ? prev.map((r) => (r.id === next.id ? next : r)) : [next, ...prev];
    });
    toast.success(editing ? `“${next.full_name}” güncellendi.` : `Operatör “${next.full_name}” eklendi.`);
    setOpen(false);
    setEditing(null);
  };

  const confirmDelete = () => {
    if (!pendingDelete) return;
    setRemoved((prev) => [...prev, pendingDelete.id]);
    setLocal((prev) => prev.filter((r) => r.id !== pendingDelete.id));
    toast.success(`Operatör “${pendingDelete.full_name}” silindi.`);
    setPendingDelete(null);
  };

  const columns: Column<OperatorRow>[] = [
    {
      key: "username",
      header: "Operatör",
      render: (r) => (
        <span className="flex items-center gap-2">
          <span className="flex size-8 items-center justify-center rounded-full bg-primary-soft text-[13px] font-semibold text-primary">
            {r.full_name.slice(0, 1)}
          </span>
          <span>
            <span className="font-medium text-fg">{r.full_name}</span>
            <span className="ml-1.5 text-[12.5px] text-fg-muted">@{r.username}</span>
          </span>
        </span>
      ),
    },
    {
      key: "email",
      header: "E-posta",
      render: (r) => <span className="text-[12.5px] text-fg-secondary">{r.email}</span>,
    },
    { key: "role", header: "Rol", render: (r) => <Badge tone="primary">{r.role}</Badge> },
    {
      key: "two_factor",
      header: "2FA",
      render: (r) =>
        r.two_factor ? <Badge tone="success">Açık</Badge> : <Badge tone="warning">Kapalı</Badge>,
    },
    {
      key: "action_count_7d",
      header: "7g işlem",
      render: (r) => <span className="tabular-nums">{r.action_count_7d}</span>,
      align: "right",
    },
    {
      key: "last_login_at",
      header: "Son giriş",
      render: (r) =>
        r.last_login_at ? (
          <span className="whitespace-nowrap">{formatDateTime(r.last_login_at)}</span>
        ) : (
          <span className="text-fg-faint">—</span>
        ),
    },
    {
      key: "last_ip",
      header: "Son IP",
      render: (r) =>
        r.last_ip ? (
          <span className="font-mono text-[12.5px] text-fg-secondary">{r.last_ip}</span>
        ) : (
          <span className="text-fg-faint">—</span>
        ),
    },
    {
      key: "created_at",
      header: "Katılım",
      render: (r) => <span className="whitespace-nowrap text-[12.5px] text-fg-muted">{formatDate(r.created_at)}</span>,
    },
    {
      key: "status",
      header: "Durum",
      render: (r) => <Badge tone={STATUS_TONES[r.status]}>{r.status}</Badge>,
    },
    {
      key: "actions",
      header: "",
      render: (r) => (
        <span className="flex items-center justify-end gap-1">
          <button
            type="button"
            onClick={() => openForm(r)}
            className="rounded-md px-2 py-1 text-[12.5px] font-medium text-primary hover:bg-primary-soft"
          >
            Yönet
          </button>
          <button
            type="button"
            aria-label={`${r.full_name} sil`}
            onClick={() => setPendingDelete(r)}
            className="rounded-md p-1.5 text-fg-faint transition-colors hover:bg-danger-soft hover:text-danger"
          >
            <Trash2 className="size-3.5" />
          </button>
        </span>
      ),
    },
  ];

  const rows = [
    ...local.filter((l) => !result.rows.some((r) => r.id === l.id)),
    ...result.rows.filter((r) => !removed.includes(r.id)),
  ];

  return (
    <div className="space-y-4">
      <PageHeader
        icon={ShieldUser}
        title="Operatörler"
        count={result.total}
        countLabel="operatör"
        description="Backoffice kullanıcıları — roller, 2FA durumu ve son giriş bilgileri."
        action={
          <button
            type="button"
            onClick={() => openForm()}
            className="inline-flex items-center gap-1.5 rounded-md bg-primary px-3 py-1.5 text-[13px] font-medium text-primary-fg transition-colors hover:bg-primary-hover"
          >
            <Plus className="size-3.5" /> Operatör Ekle
          </button>
        }
      />

      <div className="grid gap-3 grid-cols-2 sm:grid-cols-4">
        <Stat label="Toplam" value={result.counts.all} />
        <Stat label="Aktif" value={result.counts.active} />
        <Stat label="Pasif" value={result.counts.passive} />
        <Stat label="Askıya alındı" value={result.counts.suspended} />
      </div>

      <div className="max-w-xl">
        <Segment
          value={query.status ?? "all"}
          onChange={(v) => patch({ status: v, page: "1" })}
          options={[
            { value: "all", label: `Tümü (${result.counts.all})` },
            { value: "Aktif", label: `Aktif (${result.counts.active})` },
            { value: "Pasif", label: `Pasif (${result.counts.passive})` },
            { value: "Askıya Alındı", label: `Askıda (${result.counts.suspended})` },
          ]}
        />
      </div>

      <form onSubmit={(e) => { e.preventDefault(); apply(); }}>
        <FilterBar onReset={reset}>
          <FilterField label="Rol" className="w-full sm:w-48">
            <SelectInput
              value={values.role}
              onChange={(v) => set("role", v)}
              options={[
                { value: "all", label: "Tüm roller" },
                ...result.roles.map((r) => ({ value: r, label: r })),
              ]}
            />
          </FilterField>
          <FilterField label="Başlangıç" className="w-full sm:w-40">
            <DateInput value={values.from} onChange={(v) => set("from", v)} />
          </FilterField>
          <FilterField label="Bitiş" className="w-full sm:w-40">
            <DateInput value={values.to} onChange={(v) => set("to", v)} />
          </FilterField>
          <FilterField label="Ara" className="w-full sm:flex-1">
            <SearchInput value={values.q} onChange={(v) => set("q", v)} placeholder="Ad, kullanıcı adı, e-posta…" />
          </FilterField>
          <FilterField label=" " className="self-end">
            <button
              type="submit"
              className="inline-flex h-10 items-center gap-1.5 rounded-lg bg-primary px-4 text-sm font-medium text-primary-fg transition-colors hover:bg-primary-hover"
            >
              <Filter className="size-4" /> Filtrele
            </button>
          </FilterField>
        </FilterBar>
      </form>

      <DataTable
        columns={columns}
        rows={rows}
        rowKey={(r) => r.id}
        emptyTitle="Operatör bulunamadı"
        emptyHint="Seçili filtrelerle eşleşen operatör yok."
        pagination={{
          page: query.page,
          pageSize: query.pageSize,
          total: result.total + local.length - removed.length,
          onPageChange: (p) => patch({ page: String(p) }),
          onPageSizeChange: (n) => patch({ size: String(n), page: "1" }),
        }}
      />

      <FormModal
        open={open}
        title={editing ? "Operatörü Düzenle" : "Yeni Operatör"}
        description={
          editing
            ? `@${editing.username} hesabının bilgilerini ve yetkisini güncelleyin.`
            : "Backoffice erişimi olan yeni bir kullanıcı oluşturun."
        }
        fields={FIELDS}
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
        submitLabel={editing ? "Kaydet" : "Operatör Ekle"}
      />

      <ConfirmDialog
        open={pendingDelete !== null}
        title="Operatörü Sil"
        message={
          pendingDelete ? (
            <>
              <b>{pendingDelete.full_name}</b> (@{pendingDelete.username}) panel erişimi kaldırılacak ve
              oturumları sonlandırılacak. Bu işlem geri alınamaz.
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
