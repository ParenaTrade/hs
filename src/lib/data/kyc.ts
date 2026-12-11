import { createServiceClient } from "@/lib/supabase";
import type { KycDocument } from "@/lib/types";

export interface KycQuery {
  status?: string; // pending | approved | rejected | all
  docType?: string;
  from?: string;
  to?: string;
  page?: number;
  pageSize?: number;
}

export interface KycResult {
  rows: (KycDocument & { username: string })[];
  total: number;
  isDemo: boolean;
}

const DOC_TYPES = ["Kimlik Ön", "Kimlik Arka", "Pasaport", "Selfie", "Adres Belgesi"];
const USERS = ["ebabil", "0101kara", "buse8507", "saho42", "sevo0227", "marie34"];

function makeDemo(): (KycDocument & { username: string })[] {
  const statuses: KycDocument["status"][] = ["pending", "pending", "pending", "approved", "approved", "rejected"];
  return statuses.map((status, i) => ({
    id: `kyc-${i + 1}`,
    member_id: `m-${i}`,
    username: USERS[i % USERS.length],
    doc_type: DOC_TYPES[i % DOC_TYPES.length],
    file_path: `kyc/${1000068664 + i * 7618}.jpg`,
    status,
    reject_reason: status === "rejected" ? "Belge okunaklı değil." : null,
    reviewed_at: status === "pending" ? null : new Date(Date.now() - i * 7200000).toISOString(),
    created_at: new Date(Date.now() - (i + 1) * 14400000).toISOString(),
  }));
}

const DEMO = makeDemo();

export async function getKycDocs(q: KycQuery): Promise<KycResult> {
  const db = createServiceClient();

  if (db) {
    try {
      let query = db
        .from("kyc_documents")
        .select("*, members(username)", { count: "exact" });
      if (q.status && q.status !== "all") query = query.eq("status", q.status);
      if (q.docType) query = query.eq("doc_type", q.docType);
      if (q.from) query = query.gte("created_at", q.from);
      if (q.to) {
        const to = new Date(q.to);
        to.setHours(23, 59, 59, 999);
        query = query.lte("created_at", to.toISOString());
      }

      const page = Math.max(1, q.page ?? 1);
      const pageSize = q.pageSize ?? 20;
      const from = (page - 1) * pageSize;

      const { data, count, error } = await query
        .order("created_at", { ascending: false })
        .range(from, from + pageSize - 1);

      if (error) throw error;
      const rows = (data ?? []).map((r: Record<string, unknown>) => {
        const member = r.members as { username?: string } | null;
        const { members: _m, ...rest } = r as Record<string, unknown> & { members?: unknown };
        return { ...(rest as unknown as KycDocument), username: member?.username ?? "—" };
      });
      return { rows, total: count ?? rows.length, isDemo: false };
    } catch {
      // demo'ya düş
    }
  }

  let out = DEMO;
  if (q.status && q.status !== "all") out = out.filter((d) => d.status === q.status);
  if (q.docType) out = out.filter((d) => d.doc_type === q.docType);
  if (q.from) {
    const from = new Date(q.from).getTime();
    out = out.filter((d) => new Date(d.created_at).getTime() >= from);
  }
  if (q.to) {
    const to = new Date(q.to).setHours(23, 59, 59, 999);
    out = out.filter((d) => new Date(d.created_at).getTime() <= to);
  }

  const page = Math.max(1, q.page ?? 1);
  const pageSize = q.pageSize ?? 20;
  const start = (page - 1) * pageSize;
  return { rows: out.slice(start, start + pageSize), total: out.length, isDemo: true };
}
