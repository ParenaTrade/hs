import { NextResponse } from "next/server";
import { getSession, hasRole, hashPassword } from "@/lib/auth";
import { createServiceClient } from "@/lib/supabase";
import { writeError } from "@/lib/write-error";

/**
 * POST /api/admin/operators — Operatör CRUD (gerçek kayıt).
 * body:
 *   { action: "create", full_name, username, email, role, status, two_factor, password }
 *   { action: "update", id, full_name, username, email, role, status, two_factor, password? }
 *   { action: "delete", id }
 *
 * Güvenlik:
 *   - yalnızca Süper Admin (admin) yazabilir,
 *   - kendini silemez / kendini pasifleştiremez,
 *   - son aktif admin korunur,
 *   - parola scrypt ile hash'lenir (hashPassword),
 *   - 2FA yalnızca kurulum yapılmış operatörde açılabilir,
 *   - silmede operator_sessions cascade ile kapanır.
 */

interface Body {
  action?: "create" | "update" | "delete";
  id?: string;
  full_name?: string;
  username?: string;
  email?: string;
  role?: string;
  status?: string;
  two_factor?: string;
  password?: string;
}

const err = (error: string, status = 400) => NextResponse.json({ error }, { status });

const ROLES = ["admin", "finance", "support", "marketing", "viewer"];

export async function POST(req: Request) {
  const session = await getSession();
  if (!session) return err("Oturum bulunamadı.", 401);
  // Operatör yönetimi: yalnızca Süper Admin
  if (!hasRole(session, ["admin"])) return err("Bu işlem için yetkiniz yok.", 403);

  let body: Body;
  try {
    body = await req.json();
  } catch {
    return err("Geçersiz istek.");
  }

  const db = createServiceClient();
  if (!db) return err("Veritabanı yapılandırması yok.", 503);

  const log = (action: string, summary: string, target: string) =>
    db.from("activity_logs").insert({
      team: session.team ?? "Admin",
      operator: session.username,
      action,
      summary,
      target,
    });

  /* ── Sil ───────────────────────────────────────────────────── */
  if (body.action === "delete") {
    if (!body.id) return err("Operatör kimliği eksik.");
    if (body.id === session.sub) return err("Kendi hesabınızı silemezsiniz.", 409);

    const { data: target, error: fErr } = await db
      .from("operators")
      .select("id, username, role, active")
      .eq("id", body.id)
      .maybeSingle();
    if (fErr) return err(fErr.message, 500);
    if (!target) return err("Operatör bulunamadı.", 404);

    // Son aktif admini silmeyi engelle
    if (target.role === "admin" && target.active) {
      const { count } = await db
        .from("operators")
        .select("id", { count: "exact", head: true })
        .eq("role", "admin")
        .eq("active", true);
      if ((count ?? 0) <= 1) return err("Son aktif Süper Admin silinemez.", 409);
    }

    const { error } = await db.from("operators").delete().eq("id", body.id);
    if (error) return writeError(error);

    await log("operator.delete", `${session.username} operatörü sildi: @${target.username}`, target.username);
    return NextResponse.json({ ok: true, message: `@${target.username} silindi ve oturumları kapatıldı.` });
  }

  /* ── Oluştur / Güncelle ────────────────────────────────────── */
  const full_name = String(body.full_name ?? "").trim();
  if (full_name.length < 2) return err("Ad soyad girin.");

  const username = String(body.username ?? "").trim().toLowerCase();
  if (!/^[a-z0-9._-]{3,}$/.test(username))
    return err("Kullanıcı adı en az 3 karakter; küçük harf, nokta, tire olabilir.");

  const email = String(body.email ?? "").trim();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return err("Geçersiz e-posta adresi.");

  const role = String(body.role ?? "");
  if (!ROLES.includes(role)) return err("Geçersiz rol.");

  const active = body.status !== "Pasif";
  const want2fa = body.two_factor === "on";
  const password = String(body.password ?? "");

  const patch: Record<string, unknown> = {
    full_name,
    username,
    email,
    role,
    active,
  };

  if (body.action === "update") {
    if (!body.id) return err("Operatör kimliği eksik.");
    if (body.id === session.sub && (!active || role !== "admin"))
      return err("Kendi rolünüzü veya durumunuzu değiştiremezsiniz.", 409);

    const { data: before, error: fErr } = await db
      .from("operators")
      .select("id, username, role, active, totp_enabled, totp_secret")
      .eq("id", body.id)
      .maybeSingle();
    if (fErr) return err(fErr.message, 500);
    if (!before) return err("Operatör bulunamadı.", 404);

    // Son aktif adminin rolünü/durumunu düşürmeyi engelle
    if (before.role === "admin" && before.active && (role !== "admin" || !active)) {
      const { count } = await db
        .from("operators")
        .select("id", { count: "exact", head: true })
        .eq("role", "admin")
        .eq("active", true);
      if ((count ?? 0) <= 1) return err("Son aktif Süper Admin pasifleştirilemez.", 409);
    }

    // 2FA: yalnızca kurulum yapılmış operatörde açılabilir
    if (want2fa && !before.totp_secret)
      return err("Bu operatör için 2FA kurulumu yapılmamış — Güvenlik sayfasından kurulum yapılmalı.", 409);
    patch.totp_enabled = want2fa && Boolean(before.totp_secret);

    if (password) {
      if (password.length < 8) return err("Parola en az 8 karakter olmalıdır.");
      patch.password_hash = hashPassword(password);
    }

    // Kullanıcı adı / e-posta çakışması
    const clash = await db
      .from("operators")
      .select("id")
      .or(`username.eq.${username},email.eq.${email}`)
      .neq("id", body.id)
      .limit(1);
    if (clash.error) return err(clash.error.message, 500);
    if ((clash.data ?? []).length > 0)
      return err("Bu kullanıcı adı veya e-posta başka bir operatörde kayıtlı.", 409);

    const { data, error } = await db
      .from("operators")
      .update(patch)
      .eq("id", body.id)
      .select("id, username")
      .maybeSingle();
    if (error) return writeError(error);
    if (!data) return err("Operatör güncellenemedi.", 500);

    await log(
      "operator.update",
      `${session.username} operatörü güncelledi: @${data.username} (${role}, ${active ? "aktif" : "pasif"})`,
      data.username,
    );
    return NextResponse.json({ ok: true, message: `@${data.username} güncellendi.` });
  }

  if (body.action !== "create") return err("Geçersiz işlem.");

  if (password.length < 8) return err("Geçici parola en az 8 karakter olmalıdır.");

  const clash = await db
    .from("operators")
    .select("id")
    .or(`username.eq.${username},email.eq.${email}`)
    .limit(1);
  if (clash.error) return err(clash.error.message, 500);
  if ((clash.data ?? []).length > 0) return err("Bu kullanıcı adı veya e-posta zaten kayıtlı.", 409);

  const { data, error } = await db
    .from("operators")
    .insert({
      full_name,
      username,
      email,
      role,
      active,
      // Yeni operatörde 2FA kurulumu yok → açık istenemez
      totp_enabled: false,
      password_hash: hashPassword(password),
      team: role === "finance" ? "Finans" : role === "support" ? "Canlı" : "Admin",
    })
    .select("id, username")
    .maybeSingle();
  if (error) return writeError(error);
  if (!data) return err("Operatör oluşturulamadı.", 500);

  await log(
    "operator.create",
    `${session.username} yeni operatör ekledi: @${data.username} (${role})`,
    data.username,
  );
  return NextResponse.json({
    ok: true,
    message: `@${data.username} eklendi. Geçici parola belirlendi.`,
    id: data.id,
  });
}
