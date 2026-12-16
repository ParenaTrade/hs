import { NextResponse } from "next/server";
import { getSession, hasRole } from "@/lib/auth";
import { createServiceClient } from "@/lib/supabase";
import { DEFAULT_TEMPLATES } from "@/lib/data/permission-templates";

/**
 * POST /api/admin/permission-templates — Yetki şablonu işlemleri.
 * body:
 *   { action: "upsert", id?, name, permissions[] } → oluştur/güncelle
 *   { action: "delete", id }                       → sil
 *   { action: "reset" }                            → varsayılan şablonları yükle
 */

interface Body {
  action?: "upsert" | "delete" | "reset";
  id?: string;
  name?: string;
  permissions?: string[];
}

const err = (error: string, status = 400) => NextResponse.json({ error }, { status });

export async function POST(req: Request) {
  const session = await getSession();
  if (!session) return err("Oturum bulunamadı.", 401);
  // Yetki şablonları: yalnızca Süper Admin
  if (!hasRole(session, ["admin"])) return err("Bu işlem için yetkiniz yok.", 403);

  let body: Body;
  try {
    body = await req.json();
  } catch {
    return err("Geçersiz istek.");
  }

  const db = createServiceClient();
  if (!db) return err("Veritabanı yapılandırması yok.", 503);

  const log = (action: string, summary: string, target?: string) =>
    db.from("activity_logs").insert({
      team: session.team ?? "Admin",
      operator: session.username,
      action,
      summary,
      target: target ?? null,
    });

  /* ── Oluştur / Güncelle ────────────────────────────────────── */
  if (body.action === "upsert") {
    const name = (body.name ?? "").trim();
    const permissions = Array.isArray(body.permissions) ? body.permissions : [];
    if (name.length < 3) return err("Şablon adı en az 3 karakter olmalıdır.");
    if (permissions.length === 0) return err("En az bir yetki seçin.");

    if (body.id && !body.id.startsWith("tpl-") && !body.id.startsWith("def-")) {
      const { error } = await db
        .from("permission_templates")
        .update({ name, permissions, updated_at: new Date().toISOString() })
        .eq("id", body.id);
      if (error) return err(error.message, 500);
      await log("permission_templates.update", `${session.username} şablonu güncelledi: ${name}`, body.id);
      return NextResponse.json({ ok: true, message: `“${name}” şablonu güncellendi.` });
    }

    const { data, error } = await db
      .from("permission_templates")
      .insert({ name, permissions })
      .select("id, name, permissions")
      .single();
    if (error) {
      if (error.code === "23505") return err("Bu adda bir şablon zaten var.", 409);
      return err(error.message, 500);
    }
    await log("permission_templates.create", `${session.username} şablon oluşturdu: ${name}`, data.id);
    return NextResponse.json({ ok: true, message: `“${name}” şablonu oluşturuldu.`, row: data });
  }

  /* ── Sil ───────────────────────────────────────────────────── */
  if (body.action === "delete") {
    if (!body.id) return err("Şablon kimliği eksik.");
    const { data, error } = await db
      .from("permission_templates")
      .delete()
      .eq("id", body.id)
      .select("name")
      .maybeSingle();
    if (error) return err(error.message, 500);
    if (!data) return err("Şablon bulunamadı.", 404);
    await log("permission_templates.delete", `${session.username} şablonu sildi: ${data.name}`, body.id);
    return NextResponse.json({ ok: true, message: `“${data.name}” şablonu silindi.` });
  }

  /* ── Varsayılanları yükle ──────────────────────────────────── */
  if (body.action === "reset") {
    const { error } = await db
      .from("permission_templates")
      .upsert(
        DEFAULT_TEMPLATES.map((t) => ({
          name: t.name,
          permissions: t.permissions,
          updated_at: new Date().toISOString(),
        })),
        { onConflict: "name" },
      );
    if (error) return err(error.message, 500);
    await log("permission_templates.reset", `${session.username} varsayılan şablonları yükledi`);
    return NextResponse.json({ ok: true, message: "Varsayılan şablonlar yüklendi." });
  }

  return err("Geçersiz işlem.");
}
