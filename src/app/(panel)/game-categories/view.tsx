"use client";

import { useState } from "react";
import { LayoutGrid, Filter, Plus, Trash2 } from "lucide-react";
import { PageHeader } from "@/components/ui/page-header";
import { FilterBar, FilterField, SearchInput, SelectInput } from "@/components/ui/filter-bar";
import { Segment } from "@/components/ui/segment";
import { DataTable, type Column } from "@/components/ui/data-table";
import { Badge } from "@/components/ui/badge";
import { FormModal, validateFields, type FieldDef } from "@/components/ui/form-modal";
import { ConfirmDialog } from "@/components/ui/modal";
import { useToast } from "@/components/ui/toast";
import { useFilters } from "@/hooks/use-filters";
import { formatDate, formatTRY } from "@/lib/format";
import type { CategoryQuery, CategoryResult, CategoryRow } from "@/lib/data/categories";

const DEFAULTS: Record<string, string> = {
  kind: "all",
  visible: "all",
  q: "",
  page: "1",
  size: "20",
};

const CATEGORY_FIELDS: FieldDef[] = [
  { name: "name", label: "Kategori adı", required: true, placeholder: "ör. Canlı Casino" },
  {
    name: "slug",
    label: "Slug",
    required: true,
    placeholder: "canli-casino",
    hint: "URL için: küçük harf ve tire.",
    validate: (v) => (/^[a-z0-9-]+$/.test(v) ? null : "Sadece küçük harf, rakam ve tire kullanın."),
  },
  {
    name: "kind",
    label: "Tür",
    type: "select",
    required: true,
    options: ["Casino", "Spor", "Diğer"].map((v) => ({ value: v, label: v })),
  },
  { name: "icon", label: "İkon (emoji)", required: true, placeholder: "ör. 🎰" },
  { name: "sort_order", label: "Sıra", type: "number", required: true, min: 0 },
  {
    name: "visible",
    label: "Görünürlük",
    type: "select",
    required: true,
    options: [
      { value: "on", label: "Görünür" },
      { value: "off", label: "Gizli" },
    ],
  },
];

export function CategoriesView({ query, result }: { query: CategoryQuery; result: CategoryResult }) {
  const { values, set, apply, reset, patch } = useFilters(DEFAULTS);
  const toast = useToast();

  const [local, setLocal] = useState<CategoryRow[]>([]);
  const [removed, setRemoved] = useState<string[]>([]);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<CategoryRow | null>(null);
  const [form, setForm] = useState<Record<string, string>>({});
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [pendingDelete, setPendingDelete] = useState<CategoryRow | null>(null);

  const openForm = (row?: CategoryRow) => {
    setErrors({});
    if (row) {
      setEditing(row);
      setForm({
        name: row.name,
        slug: row.slug,
        kind: row.kind,
        icon: row.icon,
        sort_order: String(row.sort_order),
        visible: row.visible ? "on" : "off",
      });
    } else {
      setEditing(null);
      setForm({ name: "", slug: "", kind: "Casino", icon: "", sort_order: "", visible: "on" });
    }
    setOpen(true);
  };

  const submit = () => {
    const errs = validateFields(CATEGORY_FIELDS, form);
    setErrors(errs);
    if (Object.keys(errs).length > 0) return;

    const next: CategoryRow = {
      id: editing?.id ?? `cat-local-${Date.now()}`,
      name: form.name,
      slug: form.slug,
      kind: form.kind as CategoryRow["kind"],
      icon: form.icon,
      sort_order: Number(form.sort_order),
      visible: form.visible === "on",
      game_count: editing?.game_count ?? 0,
      turnover_30d: editing?.turnover_30d ?? 0,
      updated_at: new Date().toISOString().slice(0, 10),
    };

    setLocal((prev) => {
      const exists = prev.some((r) => r.id === next.id);
      return exists ? prev.map((r) => (r.id === next.id ? next : r)) : [next, ...prev];
    });
    toast.success(editing ? `“${next.name}” güncellendi.` : `“${next.name}” kategorisi eklendi.`);
    setOpen(false);
    setEditing(null);
  };

  const confirmDelete = () => {
    if (!pendingDelete) return;
    setRemoved((prev) => [...prev, pendingDelete.id]);
    setLocal((prev) => prev.filter((r) => r.id !== pendingDelete.id));
    toast.success(`“${pendingDelete.name}” silindi.`);
    setPendingDelete(null);
  };

  const columns: Column<CategoryRow>[] = [
    {
      key: "sort_order",
      header: "#",
      render: (r) => <span className="tabular-nums text-fg-muted">{r.sort_order}</span>,
      align: "right",
    },
    {
      key: "name",
      header: "Kategori",
      render: (r) => (
        <span className="flex items-center gap-2">
          <span className="text-base leading-none">{r.icon}</span>
          <span>
            <span className="font-medium text-fg">{r.name}</span>
            <span className="ml-1.5 font-mono text-[12px] text-fg-muted">/{r.slug}</span>
          </span>
        </span>
      ),
    },
    { key: "kind", header: "Tür", render: (r) => <Badge>{r.kind}</Badge> },
    {
      key: "game_count",
      header: "Oyun",
      render: (r) => <span className="tabular-nums">{r.game_count}</span>,
      align: "right",
    },
    {
      key: "turnover_30d",
      header: "30g ciro",
      render: (r) => formatTRY(r.turnover_30d),
      align: "right",
    },
    {
      key: "visible",
      header: "Görünürlük",
      render: (r) =>
        r.visible ? <Badge tone="success">Görünür</Badge> : <Badge tone="neutral">Gizli</Badge>,
    },
    {
      key: "updated_at",
      header: "Güncelleme",
      render: (r) => <span className="whitespace-nowrap text-[12.5px] text-fg-muted">{formatDate(r.updated_at)}</span>,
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
            Düzenle
          </button>
          <button
            type="button"
            aria-label={`${r.name} sil`}
            onClick={() => setPendingDelete(r)}
            className="rounded-md p-1.5 text-fg-faint transition-colors hover:bg-danger-soft hover:text-danger"
          >
            <Trash2 className="size-3.5" />
          </button>
        </span>
      ),
    },
  ];

  /** Lokal kayıtlar + silinenler uygulanmış sayfa sonuçları. */
  const rows = [
    ...local.filter((l) => !result.rows.some((r) => r.id === l.id)),
    ...result.rows.filter((r) => !removed.includes(r.id)),
  ];

  return (
    <div className="space-y-4">
      <PageHeader
        icon={LayoutGrid}
        title="Oyun Kategorileri"
        count={result.total}
        countLabel="kategori"
        description="Casino ve spor kategorileri — sıralama, görünürlük ve ciro kırılımı."
        action={
          <button
            type="button"
            onClick={() => openForm()}
            className="inline-flex items-center gap-1.5 rounded-md bg-primary px-3 py-1.5 text-[13px] font-medium text-primary-fg transition-colors hover:bg-primary-hover"
          >
            <Plus className="size-3.5" /> Yeni Kategori
          </button>
        }
      />

      <div className="max-w-xl">
        <Segment
          value={query.visible ?? "all"}
          onChange={(v) => patch({ visible: v, page: "1" })}
          options={[
            { value: "all", label: `Tümü (${result.counts.all})` },
            { value: "visible", label: `Görünür (${result.counts.visible})` },
            { value: "hidden", label: `Gizli (${result.counts.hidden})` },
          ]}
        />
      </div>

      <form onSubmit={(e) => { e.preventDefault(); apply(); }}>
        <FilterBar onReset={reset}>
          <FilterField label="Tür" className="w-full sm:w-44">
            <SelectInput
              value={values.kind}
              onChange={(v) => set("kind", v)}
              options={[
                { value: "all", label: "Tüm türler" },
                { value: "Casino", label: "Casino" },
                { value: "Spor", label: "Spor" },
                { value: "Diğer", label: "Diğer" },
              ]}
            />
          </FilterField>
          <FilterField label="Ara" className="w-full sm:flex-1">
            <SearchInput value={values.q} onChange={(v) => set("q", v)} placeholder="Kategori adı, slug…" />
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
        emptyTitle="Kategori bulunamadı"
        emptyHint="Seçili filtrelerle eşleşen kategori yok."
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
        title={editing ? "Kategoriyi Düzenle" : "Yeni Kategori"}
        description={
          editing ? `“${editing.name}” kaydını güncelleyin.` : "Oyun listesinde görünecek yeni bir kategori tanımlayın."
        }
        fields={CATEGORY_FIELDS}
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
        submitLabel={editing ? "Kaydet" : "Kategori Ekle"}
      />

      <ConfirmDialog
        open={pendingDelete !== null}
        title="Kategoriyi Sil"
        message={
          pendingDelete ? (
            <>
              <b>{pendingDelete.name}</b> kategorisi ve oyuncu arayüzünden kaldırılacak. Bu işlem geri
              alınamaz.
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
