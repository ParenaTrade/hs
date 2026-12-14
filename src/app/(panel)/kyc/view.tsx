"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { IdCard, Eye, FileText } from "lucide-react";
import { PageHeader } from "@/components/ui/page-header";
import { FilterBar, FilterField, DateInput, SelectInput } from "@/components/ui/filter-bar";
import { Segment } from "@/components/ui/segment";
import { DataTable, type Column } from "@/components/ui/data-table";
import { StatusBadge, Badge } from "@/components/ui/badge";
import { Modal } from "@/components/ui/modal";
import { DetailRows } from "@/components/ui/form-modal";
import { useToast } from "@/components/ui/toast";
import { useFilters } from "@/hooks/use-filters";
import { formatDateTime } from "@/lib/format";
import type { KycDocument } from "@/lib/types";
import type { KycQuery, KycResult } from "@/lib/data/kyc";

type Row = KycDocument & { username: string };

const STATUS_OPTIONS = [
  { value: "all", label: "Tümü" },
  { value: "pending", label: "Beklemede" },
  { value: "approved", label: "Onaylandı" },
  { value: "rejected", label: "Reddedildi" },
];

const DOC_TYPES = ["Kimlik Ön", "Kimlik Arka", "Pasaport", "Selfie", "Adres Belgesi"];

const DEFAULTS: Record<string, string> = {
  status: "pending",
  doc: "",
  from: "",
  to: "",
  page: "1",
  size: "20",
};

export function KycView({ query, result }: { query: KycQuery; result: KycResult }) {
  const { values, set, apply, reset, patch } = useFilters(DEFAULTS);
  const toast = useToast();
  const router = useRouter();
  const [detail, setDetail] = useState<Row | null>(null);

  /** KYC kararını /api/admin/kyc üzerinden gerçekten yazar. */
  const decide = async (action: "approve" | "reject") => {
    if (!detail) return;
    try {
      const res = await fetch("/api/admin/kyc", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action,
          docId: detail.id,
          reason: "Panel incelemesinde uygun bulunmadı.",
        }),
      });
      const out = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string; message?: string };
      if (!res.ok || out.error) {
        toast.error(out.error ?? "İşlem başarısız.");
        return;
      }
      toast.success(out.message ?? "İşlem tamamlandı.");
      setDetail(null);
      router.refresh();
    } catch {
      toast.error("İşlem sırasında hata oluştu.");
    }
  };

  const columns: Column<Row>[] = [
    {
      key: "uploaded",
      header: "Yüklenme",
      render: (r) => (
        <span className="whitespace-nowrap text-[13px] text-fg-muted">
          {formatDateTime(r.created_at)}
        </span>
      ),
    },
    {
      key: "member",
      header: "Üye",
      render: (r) => (
        <Link
          href={`/users/${r.member_id}`}
          className="font-medium text-fg hover:text-primary hover:underline"
        >
          {r.username}
        </Link>
      ),
    },
    {
      key: "doc",
      header: "Belge türü",
      render: (r) => <span className="text-fg-secondary">{r.doc_type}</span>,
    },
    {
      key: "status",
      header: "Durum",
      render: (r) => <StatusBadge status={r.status} />,
    },
    {
      key: "file",
      header: "Dosya",
      render: (r) => (
        <span className="flex items-center gap-1.5 font-mono text-[12.5px] text-fg-muted">
          <FileText className="size-3.5" />
          {r.file_path.split("/").pop()}
        </span>
      ),
    },
    {
      key: "review",
      header: "Detay",
      render: (r) =>
        r.reject_reason ? (
          <span className="text-[12.5px] text-danger">{r.reject_reason}</span>
        ) : (
          <span className="text-[13px] text-fg-faint">—</span>
        ),
    },
    {
      key: "actions",
      header: "İşlem",
      align: "right",
      render: (r) => (
        <button
          type="button"
          onClick={() => setDetail(r)}
          className="inline-flex items-center gap-1.5 rounded-md border border-line px-2.5 py-1 text-[12.5px] font-medium text-fg-secondary transition-colors hover:bg-fill-1"
        >
          <Eye className="size-3.5" />
          İncele
        </button>
      ),
    },
  ];

  return (
    <div className="space-y-4">
      <PageHeader
        icon={IdCard}
        title="Kimlik Doğrulama (KYC)"
        count={result.total}
        countLabel="belge"
        description="Üyelerin yüklediği kimlik belgelerini inceleyin, onaylayın veya reddedin."
      />

      <form
        onSubmit={(e) => {
          e.preventDefault();
          apply();
        }}
      >
        <FilterBar onReset={reset}>
          <FilterField label="Durum" className="min-w-[320px] flex-1">
            <Segment
              options={STATUS_OPTIONS}
              value={values.status}
              onChange={(v) => set("status", v)}
              label="Durum"
            />
          </FilterField>

          <FilterField label="Başlangıç" className="w-full sm:w-40">
            <DateInput value={values.from} onChange={(v) => set("from", v)} />
          </FilterField>

          <FilterField label="Bitiş" className="w-full sm:w-40">
            <DateInput value={values.to} onChange={(v) => set("to", v)} />
          </FilterField>

          <FilterField label="Belge türü" className="w-full sm:w-48">
            <SelectInput
              value={values.doc}
              onChange={(v) => set("doc", v)}
              options={[{ value: "", label: "Tümü" }, ...DOC_TYPES.map((d) => ({ value: d, label: d }))]}
            />
          </FilterField>
        </FilterBar>
      </form>

      <div className="flex items-center gap-2 text-[13px] text-fg-muted">
        <Badge tone="warning">{result.total} belge</Badge>
        seçili filtrede
      </div>

      <DataTable
        columns={columns}
        rows={result.rows}
        rowKey={(r) => r.id}
        emptyTitle="Belge bulunamadı"
        emptyHint="Bu filtreye uyan kimlik belgesi kaydı yok."
        pagination={{
          page: query.page ?? 1,
          pageSize: query.pageSize ?? 20,
          total: result.total,
          onPageChange: (p) => patch({ page: String(p) }),
          onPageSizeChange: (n) => patch({ size: String(n), page: "1" }),
        }}
      />

      <Modal
        open={detail !== null}
        onClose={() => setDetail(null)}
        title="Belge İncelemesi"
        description={detail ? `${detail.doc_type} · @${detail.username}` : undefined}
        width="max-w-2xl"
        footer={
          <>
            <button
              type="button"
              onClick={() => setDetail(null)}
              className="h-10 rounded-lg border border-line px-4 text-sm font-medium text-fg-secondary transition-colors hover:bg-fill-1"
            >
              Kapat
            </button>
            <button
              type="button"
              onClick={() => void decide("reject")}
              className="h-10 rounded-lg border border-danger bg-surface px-4 text-sm font-medium text-danger transition-colors hover:bg-danger-soft"
            >
              Reddet
            </button>
            <button
              type="button"
              onClick={() => void decide("approve")}
              className="h-10 rounded-lg bg-primary px-4 text-sm font-semibold text-primary-fg transition-colors hover:bg-primary-hover"
            >
              Onayla
            </button>
          </>
        }
      >
        {detail && (
          <div className="space-y-4">
            <div className="flex items-center gap-2">
              <StatusBadge status={detail.status} />
              <Badge>{detail.doc_type}</Badge>
              <span className="text-[13px] text-fg-muted">
                Yüklenme: <b className="text-fg">{formatDateTime(detail.created_at)}</b>
              </span>
            </div>

            <div className="flex min-h-40 items-center justify-center rounded-lg border border-dashed border-line bg-sunken">
              <div className="text-center">
                <FileText className="mx-auto size-8 text-fg-faint" />
                <div className="mt-2 font-mono text-[12.5px] text-fg-muted">
                  {detail.file_path.split("/").pop()}
                </div>
                <div className="mt-1 text-[12px] text-fg-faint">Önizleme (demo)</div>
              </div>
            </div>

            <DetailRows
              rows={[
                ["Üye", `@${detail.username}`],
                ["Belge türü", detail.doc_type],
                ["Dosya yolu", <code key="p" className="break-all font-mono text-[12px]">{detail.file_path}</code>],
                ["Yüklenme", formatDateTime(detail.created_at)],
                ["Reddedilme nedeni", detail.reject_reason ?? "—"],
              ]}
            />
          </div>
        )}
      </Modal>
    </div>
  );
}
