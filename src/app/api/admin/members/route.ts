import { NextResponse } from "next/server";
import { getSession, hasRole } from "@/lib/auth";
import { createServiceClient } from "@/lib/supabase";
import { getSetting } from "@/lib/data/settings";
import { sendMail, type SmtpConfig } from "@/lib/mail";

/**
 * POST /api/admin/members — Üye işlem yazma yolları (paneldeki tüm üye aksiyonları).
 *
 * body: { action, memberId?, ... }
 *   adjust-balance  { amount, note }        → bakiye düzelt + transactions kaydı
 *   bonus           { amount, reason }      → ekstra bonus ekle + transactions kaydı
 *   note            { note }                → operatör notu ekle
 *   profile         { first_name, last_name, email, phone }
 *   partner         { username }            → referral_of güncelle
 *   suspend | delete | unverify             → members.status / verification
 *   reset-password                         → verification_codes (password_reset) üret
 *   mail            { subject, message }    → member_notifications + gerçek SMTP gönderimi
 *   push            { message }             → member_notifications (kanal=push)
 *   notify          { memberIds[], message }→ toplu bildirim
 *   restrictions    { restrictions }        → members.restrictions jsonb
 *   tags            { tags[] }              → members.tags
 *   revoke-sessions                         → members.session_revoked_at (tüm oturumları kapat)
 *
 * 401: operatör oturumu yok. 404: üye yok.
 */

interface Body {
  action?:
    | "adjust-balance"
    | "bonus"
    | "note"
    | "profile"
    | "partner"
    | "suspend"
    | "delete"
    | "unverify"
    | "reset-password"
    | "mail"
    | "push"
    | "notify"
    | "restrictions"
    | "tags"
    | "reset-2fa"
    | "revoke-device"
    | "revoke-sessions";
  memberId?: string;
  memberIds?: string[];
  deviceId?: string;
  amount?: number;
  note?: string;
  reason?: string;
  first_name?: string;
  last_name?: string;
  email?: string;
  phone?: string;
  username?: string;
  subject?: string;
  message?: string;
  audience?: string;
  restrictions?: Record<string, boolean>;
  tags?: string[];
}

const err = (error: string, status = 400) => NextResponse.json({ error }, { status });

export async function POST(req: Request) {
  const session = await getSession();
  if (!session) return err("Oturum bulunamadı.", 401);

  let body: Body;
  try {
    body = await req.json();
  } catch {
    return err("Geçersiz istek.");
  }

  // Aşama bazlı rol kapısı: finansal ve geri alınamaz işlemler
  const MEMBER_GATES: Record<string, string[]> = {
    "adjust-balance": ["admin", "finance"],
    bonus: ["admin", "finance"],
    delete: ["admin"],
    suspend: ["admin", "support"],
    unverify: ["admin", "support"],
    "reset-2fa": ["admin"],
    "revoke-device": ["admin"],
    "revoke-sessions": ["admin", "support"],
  };
  const gate = body.action ? MEMBER_GATES[body.action] : undefined;
  if (gate && !hasRole(session, gate)) return err("Bu işlem için yetkiniz yok.", 403);

  const db = createServiceClient();
  if (!db) return err("Veritabanı yapılandırması yok.", 503);

  const log = (action: string, summary: string, target?: string | null) =>
    db.from("activity_logs").insert({
      team: session.team ?? "Admin",
      operator: session.username,
      action,
      summary,
      target: target ?? null,
    });

  const { action, memberId } = body;

  /* ── Toplu bildirim (üye listesi) ───────────────────────────── */
  if (action === "notify") {
    const message = (body.message ?? "").trim();
    if (message.length < 5) return err("Bildirim metni çok kısa.");

    let ids = (body.memberIds ?? []).filter(Boolean);
    if (ids.length === 0) {
      // Kitleye göre üye seçimi (sunucu tarafı).
      let q = db.from("members").select("id");
      const audience = body.audience;
      if (audience === "active") q = q.eq("status", "active");
      else if (audience === "suspended") q = q.eq("status", "suspended");
      else if (audience === "vip") q = q.not("vip_code", "is", null);
      const { data: rows, error: sErr } = await q.limit(10000);
      if (sErr) return err(sErr.message, 500);
      ids = (rows ?? []).map((r) => r.id);
      if (ids.length === 0) return err("Hedef kitlede üye bulunamadı.");
    }

    const rows = ids.map((id) => ({
      member_id: id,
      channel: "push",
      subject: body.subject ?? null,
      body: message,
      status: "queued",
    }));
    const { error } = await db.from("member_notifications").insert(rows);
    if (error) return err(error.message, 500);

    await log("member.notify", `${session.username} ${ids.length} üyeye bildirim gönderdi`);
    return NextResponse.json({
      ok: true,
      message: `Bildirim ${ids.length} üyeye kuyruğa alındı.`,
    });
  }

  if (!memberId) return err("Üye kimliği eksik.");

  /* ── Üye kaydını çek ────────────────────────────────────────── */
  const { data: member, error: mErr } = await db
    .from("members")
    .select("id, username, email, phone, balance, status, verification, notes, referral_of")
    .eq("id", memberId)
    .maybeSingle();
  if (mErr) return err(mErr.message, 500);
  if (!member) return err("Üye bulunamadı.", 404);

  const who = `@${member.username}`;

  switch (action) {
    /* ── Bakiye düzelt ──────────────────────────────────────── */
    case "adjust-balance": {
      const amount = Number(body.amount);
      if (!Number.isFinite(amount) || amount === 0) return err("Geçerli bir tutar girin.");
      if (!body.note?.trim()) return err("Düzeltme gerekçesi zorunludur.");

      const next = Number(member.balance) + amount;
      if (next < 0) return err("Bakiye sıfırın altına düşemez.");

      const { error } = await db
        .from("members")
        .update({ balance: next, updated_at: new Date().toISOString() })
        .eq("id", memberId);
      if (error) return err(error.message, 500);

      const { error: tErr } = await db.from("transactions").insert({
        member_id: memberId,
        type: "balance_correction",
        status: "approved",
        amount,
        try_amount: amount,
        provider: "manual",
        meta: { note: body.note, by: session.username },
        decided_at: new Date().toISOString(),
      });
      if (tErr) return err(tErr.message, 500);

      await log(
        "member.balance",
        `${session.username} ${who} üyesinin bakiyesini ${amount > 0 ? "+" : ""}${amount} düzeltti: ${body.note}`,
        memberId,
      );
      return NextResponse.json({
        ok: true,
        message: `Bakiye güncellendi. Yeni bakiye: ${next.toLocaleString("tr-TR", { maximumFractionDigits: 2 })} ₺`,
      });
    }

    /* ── Ekstra bonus ───────────────────────────────────────── */
    case "bonus": {
      const amount = Number(body.amount);
      if (!Number.isFinite(amount) || amount <= 0) return err("Tutar sıfırdan büyük olmalı.");
      if (!body.reason?.trim()) return err("Gerekçe zorunludur.");

      const next = Number(member.balance) + amount;
      const { error } = await db
        .from("members")
        .update({ balance: next, updated_at: new Date().toISOString() })
        .eq("id", memberId);
      if (error) return err(error.message, 500);

      const { error: tErr } = await db.from("transactions").insert({
        member_id: memberId,
        type: "bonus_grant",
        status: "approved",
        amount,
        try_amount: amount,
        provider: "manual",
        meta: { reason: body.reason, by: session.username },
        decided_at: new Date().toISOString(),
      });
      if (tErr) return err(tErr.message, 500);

      await log(
        "member.bonus",
        `${session.username} ${who} üyesine ${amount} ₺ bonus verdi: ${body.reason}`,
        memberId,
      );
      return NextResponse.json({ ok: true, message: `${amount} ₺ bonus tanımlandı.` });
    }

    /* ── Not ekle ───────────────────────────────────────────── */
    case "note": {
      const note = body.note?.trim();
      if (!note || note.length < 5) return err("Not en az 5 karakter olmalıdır.");
      const stamped = `[${new Date().toLocaleString("tr-TR")} · ${session.username}] ${note}`;
      const merged = member.notes ? `${member.notes}\n${stamped}` : stamped;
      const { error } = await db
        .from("members")
        .update({ notes: merged, updated_at: new Date().toISOString() })
        .eq("id", memberId);
      if (error) return err(error.message, 500);
      await log("member.note", `${session.username} ${who} üyesine not ekledi`, memberId);
      return NextResponse.json({ ok: true, message: "Not eklendi." });
    }

    /* ── Profil düzenle ─────────────────────────────────────── */
    case "profile": {
      const patch: Record<string, unknown> = { updated_at: new Date().toISOString() };
      if (body.first_name !== undefined) patch.first_name = body.first_name.trim();
      if (body.last_name !== undefined) patch.last_name = body.last_name.trim();
      if (body.email !== undefined) {
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(body.email)) return err("Geçersiz e-posta.");
        patch.email = body.email.trim();
      }
      if (body.phone !== undefined) patch.phone = body.phone.trim() || null;

      const { error } = await db.from("members").update(patch).eq("id", memberId);
      if (error) return err(error.message, 500);
      await log("member.profile", `${session.username} ${who} profilini güncelledi`, memberId);
      return NextResponse.json({ ok: true, message: "Profil güncellendi." });
    }

    /* ── Ortağı değiştir ────────────────────────────────────── */
    case "partner": {
      const target = (body.username ?? "").replace(/^@/, "").trim();
      if (!target) return err("Ortak kullanıcı adı boş olamaz.");

      const { data: partner } = await db
        .from("members")
        .select("id, username")
        .ilike("username", target)
        .maybeSingle();
      if (!partner) return err(`@${target} adında üye bulunamadı.`, 404);
      if (partner.id === memberId) return err("Üye kendi kendine ortak olamaz.");

      const { error } = await db
        .from("members")
        .update({ referral_of: partner.id, updated_at: new Date().toISOString() })
        .eq("id", memberId);
      if (error) return err(error.message, 500);
      await log(
        "member.partner",
        `${session.username} ${who} üyesinin ortağı @${partner.username} oldu`,
        memberId,
      );
      return NextResponse.json({ ok: true, message: `Ortak @${partner.username} olarak güncellendi.` });
    }

    /* ── Askıya al / sil / doğrulamayı kaldır ───────────────── */
    case "suspend":
    case "delete": {
      const status = action === "suspend" ? "suspended" : "deleted";
      const { error } = await db
        .from("members")
        .update({ status, session_revoked_at: new Date().toISOString(), updated_at: new Date().toISOString() })
        .eq("id", memberId);
      if (error) return err(error.message, 500);
      const label = action === "suspend" ? "askıya aldı" : "sildi";
      await log(`member.${action}`, `${session.username} ${who} üyesini ${label}`, memberId);
      return NextResponse.json({
        ok: true,
        message: action === "suspend" ? "Üyelik askıya alındı." : "Üyelik silindi (durum: silindi).",
      });
    }

    case "unverify": {
      const { error } = await db
        .from("members")
        .update({ verification: "unverified", updated_at: new Date().toISOString() })
        .eq("id", memberId);
      if (error) return err(error.message, 500);
      await log("member.unverify", `${session.username} ${who} doğrulamasını kaldırdı`, memberId);
      return NextResponse.json({ ok: true, message: "Doğrulama kaldırıldı." });
    }

    /* ── Şifre sıfırlama kodu üret ──────────────────────────── */
    case "reset-password": {
      const contact = member.email || member.phone;
      if (!contact) return err("Üyenin e-posta veya telefonu kayıtlı değil.");
      const code = String(Math.floor(100000 + Math.random() * 900000));
      const { error } = await db.from("verification_codes").insert({
        member_id: memberId,
        contact,
        code,
        purpose: "password_reset",
        expires_at: new Date(Date.now() + 30 * 60 * 1000).toISOString(),
      });
      if (error) return err(error.message, 500);
      await log(
        "member.reset-password",
        `${session.username} ${who} için şifre sıfırlama kodu üretti`,
        memberId,
      );
      return NextResponse.json({
        ok: true,
        message: `Şifre sıfırlama kodu üretildi ve ${contact} adresine işlendi (30 dk geçerli).`,
      });
    }

    /* ── Üyeye mail (gerçek SMTP) ───────────────────────────── */
    case "mail": {
      const subject = (body.subject ?? "").trim();
      const message = (body.message ?? "").trim();
      if (!subject || !message) return err("Konu ve mesaj zorunludur.");
      if (!member.email) return err("Üyenin e-posta adresi yok.");

      const smtp = await getSetting<Record<string, string | boolean>>("smtp");
      const enabled = smtp ? String(smtp.enabled ?? "true") !== "false" : false;

      const { data: row, error: iErr } = await db
        .from("member_notifications")
        .insert({
          member_id: memberId,
          channel: "mail",
          subject,
          body: message,
          status: "queued",
        })
        .select("id")
        .single();
      if (iErr) return err(iErr.message, 500);

      if (!smtp || !enabled || !smtp.host) {
        await db
          .from("member_notifications")
          .update({ status: "failed", error: "SMTP yapılandırılmamış." })
          .eq("id", row.id);
        return err("SMTP yapılandırılmamış — mail gönderilemedi (kayıt failed olarak işaretlendi).", 409);
      }

      const result = await sendMail(smtp as unknown as SmtpConfig, member.email, subject, message);
      await db
        .from("member_notifications")
        .update({
          status: result.ok ? "sent" : "failed",
          error: result.error ?? null,
        })
        .eq("id", row.id);

      if (!result.ok) return err(`SMTP gönderimi başarısız: ${result.error}`, 502);

      await log("member.mail", `${session.username} ${who} üyesine mail gönderdi: ${subject}`, memberId);
      return NextResponse.json({ ok: true, message: `Mail gönderildi (${member.email}).` });
    }

    /* ── Üyeye bildirim (üye paneli) ────────────────────────── */
    case "push": {
      const message = (body.message ?? "").trim();
      if (message.length < 10) return err("Mesaj en az 10 karakter olmalıdır.");
      const { error } = await db.from("member_notifications").insert({
        member_id: memberId,
        channel: "push",
        body: message,
        status: "queued",
      });
      if (error) return err(error.message, 500);
      await log("member.push", `${session.username} ${who} üyesine bildirim gönderdi`, memberId);
      return NextResponse.json({ ok: true, message: "Bildirim üye paneline kuyruğa alındı." });
    }

    /* ── Kısıtları kaydet ───────────────────────────────────── */
    case "restrictions": {
      if (!body.restrictions || typeof body.restrictions !== "object") return err("Kısıt verisi yok.");
      const { error } = await db
        .from("members")
        .update({ restrictions: body.restrictions, updated_at: new Date().toISOString() })
        .eq("id", memberId);
      if (error) return err(error.message, 500);
      await log("member.restrictions", `${session.username} ${who} kısıtlarını güncelledi`, memberId);
      return NextResponse.json({ ok: true, message: "Kısıtlar kaydedildi." });
    }

    /* ── Etiketleri kaydet ──────────────────────────────────── */
    case "tags": {
      if (!Array.isArray(body.tags)) return err("Etiket listesi yok.");
      const { error } = await db
        .from("members")
        .update({ tags: body.tags, updated_at: new Date().toISOString() })
        .eq("id", memberId);
      if (error) return err(error.message, 500);
      await log("member.tags", `${session.username} ${who} etiketlerini güncelledi`, memberId);
      return NextResponse.json({ ok: true, message: "Etiketler kaydedildi." });
    }

    /* ── 2FA sıfırla ────────────────────────────────────────── */
    case "reset-2fa": {
      const { error } = await db
        .from("members")
        .update({ two_fa_enabled: false, updated_at: new Date().toISOString() })
        .eq("id", memberId);
      if (error) return err(error.message, 500);
      await log("member.2fa", `${session.username} ${who} üyesinin 2FA'sını sıfırladı`, memberId);
      return NextResponse.json({ ok: true, message: "2FA sıfırlandı — üye yeniden etkinleştirebilir." });
    }

    /* ── Tek bir cihaz oturumunu kapat ──────────────────────── */
    case "revoke-device": {
      if (!body.deviceId) return err("Cihaz kimliği eksik.");
      const { error } = await db
        .from("member_devices")
        .delete()
        .eq("id", body.deviceId)
        .eq("member_id", memberId);
      if (error) return err(error.message, 500);
      await log("member.device", `${session.username} ${who} üyesinin bir cihaz oturumunu kapattı`, memberId);
      return NextResponse.json({ ok: true, message: "Cihaz oturumu kapatıldı." });
    }

    /* ── Tüm oturumları kapat ───────────────────────────────── */
    case "revoke-sessions": {
      const { error } = await db
        .from("members")
        .update({ session_revoked_at: new Date().toISOString(), updated_at: new Date().toISOString() })
        .eq("id", memberId);
      if (error) return err(error.message, 500);
      await log(
        "member.revoke",
        `${session.username} ${who} üyesinin tüm oturumlarını kapattı`,
        memberId,
      );
      return NextResponse.json({ ok: true, message: "Tüm oturumlar kapatıldı — üye yeniden giriş yapmalı." });
    }

    default:
      return err("Geçersiz işlem.");
  }
}
