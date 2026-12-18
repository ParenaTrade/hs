"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Gamepad2, Filter, Plus, Trash2 } from "lucide-react";
import { PageHeader } from "@/components/ui/page-header";
import { FilterBar, FilterField, SearchInput, DateInput, SelectInput } from "@/components/ui/filter-bar";
import { Segment } from "@/components/ui/segment";
import { DataTable, type Column } from "@/components/ui/data-table";
import { Badge } from "@/components/ui/badge";
import { FormModal, validateFields, type FieldDef } from "@/components/ui/form-modal";
import { ConfirmDialog } from "@/components/ui/modal";
import { useToast } from "@/components/ui/toast";
import { useFilters } from "@/hooks/use-filters";
import { formatDate, formatTRY } from "@/lib/format";
import type { CasinoGameQuery, CasinoGameResult, CasinoGame } from "@/lib/data/casino-games";

const DEFAULTS: Record<string, string> = {
  status: "all",
  provider: "all",
  category: "all",
  from: "",
  to: "",
  q: "",
  page: "1",
  size: "20",
};

const STATUS_TONES: Record<string, "success" | "neutral" | "warning"> = {
  Aktif: "success",
  Pasif: "neutral",
  Bakım: "warning",
};

/** Sağlayıcı/kategori listesi DB'den gelir → alan listesi buna göre kurulur. */
function buildGameFields(providers: string[], categories: string[]): FieldDef[] {
  const list = providers.length > 0 ? providers : ["PRAGMATIC", "EVOLUTION", "NETENT"];
  const cats =
    categories.length > 0
      ? categories
      : ["Slot", "Canlı Casino", "Masa Oyunları", "Jackpot", "Crash", "Kazı Kazan"];
  return [
    { name: "name", label: "Oyun adı", required: true, placeholder: "ör. Sweet Bonanza" },
    {
      name: "provider",
      label: "Sağlayıcı",
      type: "select",
      required: true,
      options: list.map((v) => ({ value: v, label: v })),
    },
  {
    name: "category",
    label: "Kategori",
    type: "select",
    required: true,
    options: cats.map((v) => ({
      value: v,
      label: v,
    })),
  },
  { name: "rtp", label: "RTP (%)", type: "number", required: true, min: 80, max: 99.9, hint: "80 – 99.9 arası." },
  {
    name: "status",
    label: "Durum",
    type: "select",
    required: true,
    options: ["Aktif", "Pasif", "Bakım"].map((v) => ({ value: v, label: v })),
  },
  {
    name: "featured",
    label: "Öne çıkan",
    type: "select",
    required: true,
    options: [
      { value: "on", label: "Evet" },
      { value: "off", label: "Hayır" },
    ],
  },
  ];
}

export function CasinoGamesView({ query, result }: { query: CasinoGameQuery; result: CasinoGameResult }) {
  const { values, set, apply, reset, patch } = useFilters(DEFAULTS);
  const toast = useToast();
  const router = useRouter();

  const GAME_FIELDS = buildGameFields(result.providers, result.categories);

  const [busy, setBusy] = useState(false);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<CasinoGame | null>(null);
  const [form, setForm] = useState<Record<string, string>>({});
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [pendingDelete, setPendingDelete] = useState<CasinoGame | null>(null);

  const openForm = (row?: CasinoGame) => {
    setErrors({});
    if (row) {
      setEditing(row);
      setForm({
        name: row.name,
        provider: row.provider,
        category: row.category,
        rtp: String(row.rtp),
        status: row.status,
        featured: row.featured ? "on" : "off",
      });
    } else {
      setEditing(null);
      setForm({
        name: "",
        provider: result.providers[0] ?? "PRAGMATIC",
        category: "Slot",
        rtp: "96.5",
        status: "Aktif",
        featured: "off",
      });
    }
    setOpen(true);
  };

  const submit = async () => {
    const errs = validateFields(GAME_FIELDS, form);
    setErrors(errs);
    if (Object.keys(errs).length > 0 || busy) return;
    setBusy(true);
    try {
      const res = await fetch("/api/admin/games", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: editing ? "update" : "create",
          id: editing?.id,
          name: form.name,
          provider: form.provider,
          category: form.category,
          rtp: Number(form.rtp),
          status: form.status,
          featured: form.featured === "on",
        }),
      });
      const out = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        error?: string;
        message?: string;
      };
      if (!res.ok || out.error) {
        toast.error(out.error ?? "Kaydedilemedi.");
        return;
      }
      toast.success(out.message ?? "Kaydedildi.");
      setOpen(false);
      setEditing(null);
      router.refresh(); // tablo anında güncellenir
    } catch {
      toast.error("Bağlantı hatası, tekrar deneyin.");
    } finally {
      setBusy(false);
    }
  };

  const confirmDelete = async () => {
    if (!pendingDelete || busy) return;
    setBusy(true);
    try {
      const res = await fetch("/api/admin/games", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "delete", id: pendingDelete.id }),
      });
      const out = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        error?: string;
        message?: string;
      };
      if (!res.ok || out.error) {
        toast.error(out.error ?? "Silinemedi.");
        return;
      }
      toast.success(out.message ?? "Silindi.");
      setPendingDelete(null);
      router.refresh();
    } catch {
      toast.error("Bağlantı hatası, tekrar deneyin.");
    } finally {
      setBusy(false);
    }
  };

  const columns: Column<CasinoGame>[] = [
    {
      key: "name",
      header: "Oyun",
      render: (r) => (
        <span className="flex items-center gap-2">
          {r.featured && <Badge tone="primary">Öne çıkan</Badge>}
          <span className="font-medium text-fg">{r.name}</span>
        </span>
      ),
    },
    {
      key: "provider",
      header: "Sağlayıcı",
      render: (r) => <Badge>{r.provider}</Badge>,
    },
    { key: "category", header: "Kategori", render: (r) => r.category },
    { key: "rtp", header: "RTP", render: (r) => <span className="tabular-nums">%{r.rtp.toFixed(2)}</span>, align: "right" },
    { key: "rounds", header: "Tur", render: (r) => r.rounds.toLocaleString("tr-TR"), align: "right" },
    { key: "turnover", header: "Ciro", render: (r) => formatTRY(r.turnover), align: "right" },
    { key: "ggr", header: "GGR", render: (r) => <span className="text-success">{formatTRY(r.ggr)}</span>, align: "right" },
    {
      key: "updated_at",
      header: "Güncelleme",
      render: (r) => <span className="whitespace-nowrap text-[12.5px] text-fg-muted">{formatDate(r.updated_at)}</span>,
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

  const rows = result.rows;

  return (
    <div className="space-y-4">
      <PageHeader
        icon={Gamepad2}
        title="Casino Oyunları"
        count={result.total}
        countLabel="oyun"
        description="Tüm sağlayıcıların oyunları — RTP, ciro, GGR ve yayın durumu."
        action={
          <button
            type="button"
            onClick={() => openForm()}
            className="inline-flex items-center gap-1.5 rounded-md bg-primary px-3 py-1.5 text-[13px] font-medium text-primary-fg transition-colors hover:bg-primary-hover"
          >
            <Plus className="size-3.5" /> Oyun Ekle
          </button>
        }
      />

      <div className="max-w-xl">
        <Segment
          value={query.status ?? "all"}
          onChange={(v) => patch({ status: v, page: "1" })}
          options={[
            { value: "all", label: `Tümü (${result.counts.all})` },
            { value: "Aktif", label: `Aktif (${result.counts.active})` },
            { value: "Bakım", label: `Bakım (${result.counts.maintenance})` },
            { value: "Pasif", label: `Pasif (${result.counts.passive})` },
          ]}
        />
      </div>

      <form onSubmit={(e) => { e.preventDefault(); apply(); }}>
        <FilterBar onReset={reset}>
          <FilterField label="Sağlayıcı" className="w-full sm:w-48">
            <SelectInput
              value={values.provider}
              onChange={(v) => set("provider", v)}
              options={[
                { value: "all", label: "Tüm sağlayıcılar" },
                ...result.providers.map((p) => ({ value: p, label: p })),
              ]}
            />
          </FilterField>
          <FilterField label="Kategori" className="w-full sm:w-44">
            <SelectInput
              value={values.category}
              onChange={(v) => set("category", v)}
              options={[
                { value: "all", label: "Tüm kategoriler" },
                { value: "Slot", label: "Slot" },
                { value: "Canlı Casino", label: "Canlı Casino" },
                { value: "Masa Oyunları", label: "Masa Oyunları" },
                { value: "Jackpot", label: "Jackpot" },
                { value: "Crash", label: "Crash" },
                { value: "Kazı Kazan", label: "Kazı Kazan" },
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
            <SearchInput value={values.q} onChange={(v) => set("q", v)} placeholder="Oyun, sağlayıcı…" />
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
        emptyTitle="Oyun bulunamadı"
        emptyHint="Seçili filtrelerle eşleşen oyun yok."
        pagination={{
          page: query.page,
          pageSize: query.pageSize,
          total: result.total,
          onPageChange: (p) => patch({ page: String(p) }),
          onPageSizeChange: (n) => patch({ size: String(n), page: "1" }),
        }}
      />

      <FormModal
        open={open}
        title={editing ? "Oyunu Düzenle" : "Yeni Oyun Ekle"}
        description={
          editing ? `“${editing.name}” kaydını güncelleyin.` : "Katalog yeni bir oyun tanımlayın."
        }
        fields={GAME_FIELDS}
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
        submitLabel={editing ? "Kaydet" : "Oyun Ekle"}
      />

      <ConfirmDialog
        open={pendingDelete !== null}
        title="Oyunu Sil"
        message={
          pendingDelete ? (
            <>
              <b>{pendingDelete.name}</b> katalogdan kaldırılacak. Geçmişte{" "}
              {pendingDelete.rounds.toLocaleString("tr-TR")} tur oynanmış. Bu işlem geri alınamaz.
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
