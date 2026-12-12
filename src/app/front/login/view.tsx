"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  Loader2,
  ShieldCheck,
} from "lucide-react";
import { Wordmark } from "@/components/wordmark";
import { useMemberSession } from "@/hooks/use-member-session";

type Mode = "login" | "register" | "reset" | "verify";
type RegStep = 1 | 2 | 3;

interface Errors {
  [key: string]: string | undefined;
}

const inputCls =
  "h-11 w-full rounded-lg border border-[#1c3a5e] bg-[#0a1a30] px-3.5 text-sm text-white outline-none transition-colors placeholder:text-[#5f7ba3] focus:border-[#33e0f2] focus:ring-2 focus:ring-[#33e0f2]/25";

const labelCls = "mb-1.5 block text-[13px] font-medium text-[#9db4d4]";

const CITIES = [
  "İstanbul", "Ankara", "İzmir", "Bursa", "Antalya", "Adana", "Konya", "Gaziantep",
  "Şanlıurfa", "Kocaeli", "Mersin", "Diyarbakır", "Kayseri", "Samsun", "Trabzon",
  "Eskişehir", "Denizli", "Manisa", "Balıkesir", "Van", "Batman", "Elazığ", "Malatya",
];

const COUNTRIES = [
  "Turkey", "Germany", "Netherlands", "France", "United Kingdom", "Azerbaijan",
  "Iraq", "Cyprus", "Norway", "Sweden", "Denmark", "Belgium", "Switzerland",
];

const MONTHS = [
  "Ocak", "Şubat", "Mart", "Nisan", "Mayıs", "Haziran",
  "Temmuz", "Ağustos", "Eylül", "Ekim", "Kasım", "Aralık",
];

const CURRENT_YEAR = new Date().getFullYear();
const YEARS = Array.from({ length: 80 }, (_, i) => CURRENT_YEAR - 18 - i);

export function LoginView() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const rawMode = searchParams.get("mode");
  const mode: Mode =
    rawMode === "register"
      ? "register"
      : rawMode === "reset"
        ? "reset"
        : rawMode === "verify"
          ? "verify"
          : "login";

  /* ── Ortak ─────────────────────────────────────────────── */
  const [errors, setErrors] = useState<Errors>({});
  const [loading, setLoading] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [year, setYear] = useState<number | null>(null);

  /* ── Giriş / sıfırlama ─────────────────────────────────── */
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [remember, setRemember] = useState(true);
  const [email, setEmail] = useState("");

  /* ── Kayıt: Adım 1 ────────────────────────────────────── */
  const [username, setUsername] = useState("");
  const [regEmail, setRegEmail] = useState("");
  const [regPassword, setRegPassword] = useState("");
  const [password2, setPassword2] = useState("");
  const [adult, setAdult] = useState(false);
  const [terms, setTerms] = useState(false);

  /* ── Kayıt: Adım 2 ────────────────────────────────────── */
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [city, setCity] = useState("");
  const [birthDay, setBirthDay] = useState("");
  const [birthMonth, setBirthMonth] = useState("");
  const [birthYear, setBirthYear] = useState("");
  const [promoCode, setPromoCode] = useState("");
  const [phone, setPhone] = useState("");
  const [tckn, setTckn] = useState("");
  const [gender, setGender] = useState("");
  const [country, setCountry] = useState("Turkey");

  /* ── Kayıt: Adım 3 (SMS) ──────────────────────────────── */
  const [step, setStep] = useState<RegStep>(1);
  const [memberId, setMemberId] = useState("");
  const [devCode, setDevCode] = useState("");
  const [smsCode, setSmsCode] = useState("");
  const [smsSent, setSmsSent] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(300); // 5 dakika
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    setYear(new Date().getFullYear());
    setErrors({});
    setNotice(null);
  }, [mode]);

  // Girişli üye tekrar giriş sayfasına gelirse doğrudan panele yönlendir.
  const session = useMemberSession();
  useEffect(() => {
    if (mode !== "login") return;
    if (!session.loading && session.authed) router.replace("/front/panel");
  }, [mode, session.loading, session.authed, router]);

  // Mod değişince kayıt adımını başa al
  useEffect(() => {
    if (mode !== "register" && mode !== "verify") return;
    // Doğrulama modunda doğrudan 3. adıma (SMS) geçilir.
    setStep(mode === "verify" ? 3 : 1);
    setSmsCode("");
    setSmsSent(mode === "verify");
    setSecondsLeft(300);
    if (timerRef.current) clearInterval(timerRef.current);
  }, [mode]);

  // SMS geri sayımı
  useEffect(() => {
    if (step !== 3 || !smsSent) return;
    if (timerRef.current) clearInterval(timerRef.current);
    timerRef.current = setInterval(() => {
      setSecondsLeft((s) => {
        if (s <= 1) {
          if (timerRef.current) clearInterval(timerRef.current);
          return 0;
        }
        return s - 1;
      });
    }, 1000);
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [step, smsSent]);

  const setMode = (m: Mode) => {
    router.replace(m === "login" ? "/front/login" : `/front/login?mode=${m}`);
  };

  const mmss = `${String(Math.floor(secondsLeft / 60)).padStart(2, "0")}:${String(
    secondsLeft % 60,
  ).padStart(2, "0")}`;

  /* ── Doğrulamalar ──────────────────────────────────────── */

  function validateStep1(): boolean {
    const e: Errors = {};
    if (!username.trim()) e.username = "Kullanıcı adı zorunludur.";
    else if (username.trim().length < 3) e.username = "Kullanıcı adı en az 3 karakter olmalı.";
    if (!regEmail.trim()) e.regEmail = "E-posta adresi zorunludur.";
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(regEmail.trim()))
      e.regEmail = "Geçerli bir e-posta girin.";
    if (!regPassword) e.regPassword = "Şifre zorunludur.";
    else if (regPassword.length < 6) e.regPassword = "Şifre en az 6 karakter olmalı.";
    if (!password2) e.password2 = "Şifreyi onaylayın.";
    else if (regPassword !== password2) e.password2 = "Şifreler eşleşmiyor.";
    if (!adult) e.adult = "18 yaşından büyük olduğunuzu onaylayın.";
    if (!terms) e.terms = "Kullanım Şartları ve Gizlilik Politikası'nı kabul edin.";
    setErrors(e);
    return Object.keys(e).length === 0;
  }

  function validateStep2(): boolean {
    const e: Errors = {};
    if (firstName.trim().length < 2) e.firstName = "Ad zorunludur.";
    if (lastName.trim().length < 2) e.lastName = "Soyad zorunludur.";
    if (!city) e.city = "Şehir seçin.";
    if (!birthDay || !birthMonth || !birthYear) e.birthDate = "Doğum tarihini seçin.";
    if (!phone.trim()) e.phone = "Cep telefonu zorunludur.";
    else if (!/^(\+90|0)?\s?5\d{2}[\s-]?\d{3}[\s-]?\d{2}[\s-]?\d{2}$/.test(phone.trim()))
      e.phone = "Geçerli bir cep telefonu girin (05xx xxx xx xx).";
    if (!tckn.trim()) e.tckn = "T.C. kimlik numarası zorunludur.";
    else if (!/^\d{11}$/.test(tckn.trim())) e.tckn = "T.C. kimlik numarası 11 haneli olmalıdır.";
    else if (tckn.trim()[0] === "0") e.tckn = "T.C. kimlik numarası 0 ile başlayamaz.";
    if (!gender) e.gender = "Cinsiyet seçin.";
    if (!country) e.country = "Ülke seçin.";
    setErrors(e);
    return Object.keys(e).length === 0;
  }

  function validateLogin(): boolean {
    const e: Errors = {};
    if (!identifier.trim()) e.identifier = "Kullanıcı adı, e-posta veya telefon zorunludur.";
    if (!password) e.password = "Şifre zorunludur.";
    else if (password.length < 4) e.password = "Şifre en az 4 karakter olmalı.";
    setErrors(e);
    return Object.keys(e).length === 0;
  }

  function validateReset(): boolean {
    const e: Errors = {};
    if (!email.trim()) e.email = "E-posta adresi zorunludur.";
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim()))
      e.email = "Geçerli bir e-posta girin.";
    setErrors(e);
    return Object.keys(e).length === 0;
  }

  /* ── İstek yardımcıları ─────────────────────────────────── */

  async function postJson<T>(url: string, payload: unknown): Promise<{ res: Response; data: T }> {
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    let data: T = {} as T;
    try {
      data = (await res.json()) as T;
    } catch {
      /* gövde yok */
    }
    return { res, data };
  }

  /* ── Adım 1 → 2 ────────────────────────────────────────── */

  async function submitStep1(ev: React.FormEvent) {
    ev.preventDefault();
    setNotice(null);
    if (!validateStep1()) return;
    setStep(2);
  }

  /* ── Adım 2 → kayıt + SMS ──────────────────────────────── */

  async function submitStep2(ev: React.FormEvent) {
    ev.preventDefault();
    setNotice(null);
    if (!validateStep2()) return;
    setLoading(true);
    try {
      const birthDate = `${birthYear}-${String(Number(birthMonth) + 1).padStart(2, "0")}-${String(
        Number(birthDay),
      ).padStart(2, "0")}`;

      const { res, data } = await postJson<{
        ok?: boolean;
        error?: string;
        memberId?: string;
        phone?: string;
        devCode?: string;
      }>("/api/member/register", {
        username: username.trim(),
        email: regEmail.trim(),
        password: regPassword,
        password2,
        adult,
        acceptTerms: terms,
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        city,
        birthDate,
        promoCode: promoCode.trim(),
        phone: phone.trim(),
        tckn: tckn.trim(),
        gender,
        country,
      });

      if (!res.ok || !data.ok) {
        setErrors({ form: data.error || "Kayıt oluşturulamadı, tekrar deneyin." });
        setLoading(false);
        return;
      }

      setMemberId(data.memberId ?? "");
      setDevCode(data.devCode ?? "");
      setStep(3);
      setSmsSent(true);
      setSecondsLeft(300);
      setNotice(
        `Üyeliğiniz oluşturuldu. ${data.phone ?? phone} numarasına doğrulama kodu gönderildi.`,
      );
    } catch {
      setErrors({ form: "Bağlantı hatası, tekrar deneyin." });
    } finally {
      setLoading(false);
    }
  }

  /* ── Adım 3: SMS kodu ──────────────────────────────────── */

  async function resendCode() {
    setErrors({});
    setLoading(true);
    try {
      const { res, data } = await postJson<{ ok?: boolean; error?: string; devCode?: string }>(
        "/api/member/verify-phone",
        { phone: phone.trim(), action: "resend" },
      );
      if (!res.ok || !data.ok) {
        setErrors({ form: data.error || "Kod gönderilemedi." });
        return;
      }
      setDevCode(data.devCode ?? "");
      setSmsSent(true);
      setSecondsLeft(300);
      setNotice("Dorulama kodu tekrar gönderildi.");
    } catch {
      setErrors({ form: "Bağlantı hatası, tekrar deneyin." });
    } finally {
      setLoading(false);
    }
  }

  async function submitSms(ev: React.FormEvent) {
    ev.preventDefault();
    setNotice(null);
    const code = smsCode.replace(/\D/g, "");
    if (code.length !== 6) {
      setErrors({ smsCode: "6 haneli doğrulama kodunu girin." });
      return;
    }
    setErrors({});
    setLoading(true);
    try {
      const { res, data } = await postJson<{ ok?: boolean; error?: string; username?: string }>(
        "/api/member/verify-phone",
        { phone: phone.trim(), code, memberId },
      );
      if (!res.ok || !data.ok) {
        setErrors({ form: data.error || "Doğrulama başarısız." });
        setLoading(false);
        return;
      }
      setNotice("Telefonunuz doğrulandı, panele yönlendiriliyorsunuz…");
      window.setTimeout(() => router.push("/front/panel"), 700);
    } catch {
      setErrors({ form: "Bağlantı hatası, tekrar deneyin." });
      setLoading(false);
    }
  }

  /* ── Giriş ──────────────────────────────────────────────── */

  async function submitLogin(ev: React.FormEvent) {
    ev.preventDefault();
    setNotice(null);
    if (!validateLogin()) return;
    setLoading(true);
    try {
      const { res, data } = await postJson<{
        ok?: boolean;
        error?: string;
        next?: string;
        username?: string;
      }>("/api/member/login", { identifier: identifier.trim(), password });

      if (!res.ok || !data.ok) {
        setErrors({ form: data.error || "Giriş yapılamadı." });
        setLoading(false);
        return;
      }
      setNotice("Giriş yapılıyor…");
      window.setTimeout(
        () => router.push(data.next === "verify-phone" ? "/front/login?mode=verify" : "/front/panel"),
        500,
      );
    } catch {
      setErrors({ form: "Bağlantı hatası, tekrar deneyin." });
      setLoading(false);
    }
  }

  /* ── Şifre sıfırlama ───────────────────────────────────── */

  async function submitReset(ev: React.FormEvent) {
    ev.preventDefault();
    setNotice(null);
    if (!validateReset()) return;
    setLoading(true);
    await new Promise((r) => window.setTimeout(r, 600));
    setNotice(`Şifre sıfırlama bağlantısı ${email} adresine gönderildi.`);
    setLoading(false);
  }

  /* ── Kaydır (Adım 1 formu Adım 2'ye gider) ─────────────── */

  const showRegister = mode === "register" || mode === "verify";

  return (
    <div
      className="relative flex min-h-screen flex-col items-center justify-center bg-[#0a1a30] px-4 py-10 text-white"
      style={{ fontFamily: "var(--font-pf)" }}
    >
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            "radial-gradient(900px 420px at 50% -10%, rgba(51,224,242,.16), transparent 70%), radial-gradient(700px 380px at 90% 110%, rgba(232,184,75,.10), transparent 70%)",
        }}
      />

      <Link
        href="/front"
        className="relative mb-6 inline-flex items-center gap-1.5 text-[13px] text-[#9db4d4] transition-colors hover:text-[#33e0f2]"
      >
        <ArrowLeft className="size-3.5" /> Ana sayfaya dön
      </Link>

      <div className="relative w-full max-w-[440px]">
        <div className="mb-5 flex flex-col items-center gap-1">
          <Wordmark className="text-[30px]" />
          <span className="text-[12px] tracking-[0.35em] text-[#7e97bd]">CASİNO OYUNLARI</span>
        </div>

        <div className="rounded-2xl border border-[#1c3a5e] bg-[#0d2142]/95 p-6 shadow-[0_20px_60px_rgba(0,0,0,.45)] backdrop-blur">
          {/* Mod sekmeleri (giriş/kayıt) */}
          {(mode === "login" || mode === "register") && (
            <div className="mb-5 grid grid-cols-2 gap-1 rounded-lg border border-[#1c3a5e] bg-[#0a1a30] p-1">
              {(
                [
                  { m: "login" as Mode, label: "Giriş Yap" },
                  { m: "register" as Mode, label: "Kayıt Ol" },
                ]
              ).map((t) => (
                <button
                  key={t.m}
                  type="button"
                  onClick={() => setMode(t.m)}
                  className={`h-9 rounded-md text-[13.5px] font-bold transition-colors ${
                    mode === t.m
                      ? t.m === "register"
                        ? "bg-[#e8b84b] text-[#061224]"
                        : "bg-[#33e0f2] text-[#061224]"
                      : "text-[#9db4d4] hover:text-white"
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
          )}

          {/* Başlık + adım göstergesi */}
          <div className="mb-1 flex items-start justify-between gap-3">
            <h1 className="text-lg font-black">
              {showRegister
                ? step === 1
                  ? "Tek Tıkla Kayıt Ol"
                  : step === 2
                    ? "Üyelik Bilgileri"
                    : "Telefon Numarası Doğrulama"
                : mode === "reset"
                  ? "Şifre Sıfırla"
                  : "Tekrar Hoş Geldiniz"}
            </h1>
            {showRegister && (
              <div className="shrink-0 text-right">
                <div className="text-[12px] font-bold text-[#33e0f2]">Adım {step}</div>
                <div className="mt-1 h-1.5 w-24 overflow-hidden rounded-full bg-[#1c3a5e]">
                  <div
                    className="h-full rounded-full bg-[#33e0f2] transition-all duration-300"
                    style={{ width: `${(step / 3) * 100}%` }}
                  />
                </div>
              </div>
            )}
          </div>

          <p className="mb-4 text-[13px] text-[#7e97bd]">
            {showRegister
              ? step === 3
                ? "Aktivasyon bekleniyor… numaranızı onaylayın."
                : "100% Yatırım Bonusu + 100% Kayıp Bonusu ile kazanmaya hemen başla!"
              : mode === "reset"
                ? "E-postanıza şifre sıfırlama bağlantısı gönderelim."
                : "Hesabına giriş yap ve kazanmaya başla."}
          </p>

          {/* ═══ ADIM 1 ═══ */}
          {showRegister && step === 1 && (
            <form onSubmit={submitStep1} noValidate className="space-y-3.5">
              <div>
                <label className={labelCls} htmlFor="fe-user">KULLANICI ADI</label>
                <input
                  id="fe-user"
                  type="text"
                  autoComplete="username"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="kullanici_adi"
                  className={inputCls}
                />
                {errors.username && <p className="mt-1 text-[12px] text-[#f87171]">{errors.username}</p>}
              </div>

              <div>
                <label className={labelCls} htmlFor="fe-email">E-POSTA ADRESİ</label>
                <input
                  id="fe-email"
                  type="email"
                  autoComplete="email"
                  value={regEmail}
                  onChange={(e) => setRegEmail(e.target.value)}
                  placeholder="ornek@eposta.com"
                  className={inputCls}
                />
                {errors.regEmail && <p className="mt-1 text-[12px] text-[#f87171]">{errors.regEmail}</p>}
              </div>

              <div>
                <label className={labelCls} htmlFor="fe-pass">ŞİFRE</label>
                <div className="relative">
                  <input
                    id="fe-pass"
                    type={showPassword ? "text" : "password"}
                    autoComplete="new-password"
                    value={regPassword}
                    onChange={(e) => setRegPassword(e.target.value)}
                    placeholder="••••••••"
                    className={inputCls + " pr-11"}
                  />
                  <button
                    type="button"
                    aria-label={showPassword ? "Şifreyi gizle" : "Şifreyi göster"}
                    onClick={() => setShowPassword((v) => !v)}
                    className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1.5 text-[#7e97bd] hover:text-white"
                  >
                    {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                  </button>
                </div>
                {errors.regPassword && (
                  <p className="mt-1 text-[12px] text-[#f87171]">{errors.regPassword}</p>
                )}
              </div>

              <div>
                <label className={labelCls} htmlFor="fe-pass2">ŞİFREYİ ONAYLA</label>
                <input
                  id="fe-pass2"
                  type="password"
                  autoComplete="new-password"
                  value={password2}
                  onChange={(e) => setPassword2(e.target.value)}
                  placeholder="••••••••"
                  className={inputCls}
                />
                {errors.password2 && (
                  <p className="mt-1 text-[12px] text-[#f87171]">{errors.password2}</p>
                )}
              </div>

              {/* Onay kutuları */}
              <div className="space-y-2 pt-1">
                <label className="flex cursor-pointer items-center gap-2 text-[12.5px] text-[#9db4d4]">
                  <input
                    type="checkbox"
                    checked={adult}
                    onChange={(e) => setAdult(e.target.checked)}
                    className="size-4 accent-[#33e0f2]"
                  />
                  +18
                </label>
                <label className="flex cursor-pointer items-start gap-2 text-[12.5px] text-[#9db4d4]">
                  <input
                    type="checkbox"
                    checked={terms}
                    onChange={(e) => setTerms(e.target.checked)}
                    className="mt-0.5 size-4 accent-[#e8b84b]"
                  />
                  <span>
                    <span className="text-[#33e0f2]">Kullanım Şartları</span>&apos;nı ve{" "}
                    <span className="text-[#33e0f2]">Gizlilik Politikası</span>&apos;nı kabul ediyorum
                  </span>
                </label>
              </div>
              {(errors.adult || errors.terms) && (
                <p className="text-[12px] text-[#f87171]">{errors.adult || errors.terms}</p>
              )}

              {errors.form && <FormError msg={errors.form} />}

              <button
                type="submit"
                disabled={loading}
                className="flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-[#33e0f2] text-sm font-bold text-[#061224] transition-colors hover:bg-[#5feaf8] disabled:opacity-60"
              >
                DEVAM ET <ArrowRight className="size-4" />
              </button>
            </form>
          )}

          {/* ═══ ADIM 2 ═══ */}
          {showRegister && step === 2 && (
            <form onSubmit={submitStep2} noValidate className="space-y-3.5">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className={labelCls} htmlFor="fe-first">AD</label>
                  <input
                    id="fe-first"
                    type="text"
                    autoComplete="given-name"
                    value={firstName}
                    onChange={(e) => setFirstName(e.target.value)}
                    placeholder="Ad"
                    className={inputCls}
                  />
                  {errors.firstName && (
                    <p className="mt-1 text-[12px] text-[#f87171]">{errors.firstName}</p>
                  )}
                </div>
                <div>
                  <label className={labelCls} htmlFor="fe-last">SOYAD</label>
                  <input
                    id="fe-last"
                    type="text"
                    autoComplete="family-name"
                    value={lastName}
                    onChange={(e) => setLastName(e.target.value)}
                    placeholder="Soyad"
                    className={inputCls}
                  />
                  {errors.lastName && (
                    <p className="mt-1 text-[12px] text-[#f87171]">{errors.lastName}</p>
                  )}
                </div>
              </div>

              <div>
                <label className={labelCls} htmlFor="fe-city">ŞEHİR</label>
                <select
                  id="fe-city"
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  className={inputCls}
                >
                  <option value="">Şehir</option>
                  {CITIES.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
                {errors.city && <p className="mt-1 text-[12px] text-[#f87171]">{errors.city}</p>}
              </div>

              <div>
                <label className={labelCls}>DOĞUM TARİHİ</label>
                <div className="grid grid-cols-3 gap-2">
                  <select
                    aria-label="Gün"
                    value={birthDay}
                    onChange={(e) => setBirthDay(e.target.value)}
                    className={inputCls}
                  >
                    <option value="">Gün</option>
                    {Array.from({ length: 31 }, (_, i) => i + 1).map((d) => (
                      <option key={d} value={d}>{d}</option>
                    ))}
                  </select>
                  <select
                    aria-label="Ay"
                    value={birthMonth}
                    onChange={(e) => setBirthMonth(e.target.value)}
                    className={inputCls}
                  >
                    <option value="">Ay</option>
                    {MONTHS.map((m, i) => (
                      <option key={m} value={i}>{m}</option>
                    ))}
                  </select>
                  <select
                    aria-label="Yıl"
                    value={birthYear}
                    onChange={(e) => setBirthYear(e.target.value)}
                    className={inputCls}
                  >
                    <option value="">Yıl</option>
                    {YEARS.map((y) => (
                      <option key={y} value={y}>{y}</option>
                    ))}
                  </select>
                </div>
                {errors.birthDate && (
                  <p className="mt-1 text-[12px] text-[#f87171]">{errors.birthDate}</p>
                )}
              </div>

              <div>
                <label className={labelCls} htmlFor="fe-promo">PROMOSYON KODU</label>
                <input
                  id="fe-promo"
                  type="text"
                  value={promoCode}
                  onChange={(e) => setPromoCode(e.target.value)}
                  placeholder="Promosyon Kodu"
                  className={inputCls}
                />
              </div>

              <div>
                <label className={labelCls} htmlFor="fe-phone">CEP TELEFONU NUMARASI</label>
                <div className="flex gap-2">
                  <span className="flex h-11 shrink-0 items-center rounded-lg border border-[#1c3a5e] bg-[#0a1a30] px-3 text-sm text-[#9db4d4]">
                    🇹🇷 +90
                  </span>
                  <input
                    id="fe-phone"
                    type="tel"
                    autoComplete="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="5xx xxx xx xx"
                    className={inputCls}
                  />
                </div>
                {errors.phone && <p className="mt-1 text-[12px] text-[#f87171]">{errors.phone}</p>}
              </div>

              <div>
                <label className={labelCls} htmlFor="fe-tckn">T.C. KİMLİK NUMARASI</label>
                <input
                  id="fe-tckn"
                  type="text"
                  inputMode="numeric"
                  maxLength={11}
                  value={tckn}
                  onChange={(e) => setTckn(e.target.value.replace(/\D/g, ""))}
                  placeholder="11 haneli"
                  className={inputCls}
                />
                {errors.tckn && <p className="mt-1 text-[12px] text-[#f87171]">{errors.tckn}</p>}
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className={labelCls} htmlFor="fe-gender">CİNSİYET</label>
                  <select
                    id="fe-gender"
                    value={gender}
                    onChange={(e) => setGender(e.target.value)}
                    className={inputCls}
                  >
                    <option value="">Seçin</option>
                    <option value="male">Erkek</option>
                    <option value="female">Kadın</option>
                    <option value="other">Diğer</option>
                  </select>
                  {errors.gender && (
                    <p className="mt-1 text-[12px] text-[#f87171]">{errors.gender}</p>
                  )}
                </div>
                <div>
                  <label className={labelCls} htmlFor="fe-country">ÜLKE</label>
                  <select
                    id="fe-country"
                    value={country}
                    onChange={(e) => setCountry(e.target.value)}
                    className={inputCls}
                  >
                    {COUNTRIES.map((c) => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                  {errors.country && (
                    <p className="mt-1 text-[12px] text-[#f87171]">{errors.country}</p>
                  )}
                </div>
              </div>

              {errors.form && <FormError msg={errors.form} />}

              <div className="flex gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setStep(1)}
                  className="h-11 rounded-lg border border-[#1c3a5e] px-4 text-sm font-medium text-[#9db4d4] transition-colors hover:border-[#33e0f2] hover:text-white"
                >
                  Geri
                </button>
                <button
                  type="submit"
                  disabled={loading}
                  className="flex h-11 flex-1 items-center justify-center gap-2 rounded-lg bg-[#e8b84b] text-sm font-bold text-[#061224] transition-colors hover:bg-[#f2c966] disabled:opacity-60"
                >
                  {loading && <Loader2 className="size-4 animate-spin" />}
                  KAYIT OL <ArrowRight className="size-4" />
                </button>
              </div>
            </form>
          )}

          {/* ═══ ADIM 3 — SMS DOĞRULAMA ═══ */}
          {showRegister && step === 3 && (
            <form onSubmit={submitSms} noValidate className="space-y-3.5">
              <div>
                <label className={labelCls} htmlFor="fe-smsphone">Cep Telefonu Numarası</label>
                <div className="flex overflow-hidden rounded-lg border border-[#1c3a5e] bg-[#0a1a30]">
                  <span className="flex h-11 shrink-0 items-center gap-1 border-r border-[#1c3a5e] px-3 text-sm text-[#9db4d4]">
                    🇹🇷 +90
                  </span>
                  <input
                    id="fe-smsphone"
                    type="tel"
                    value={phone}
                    readOnly
                    className="h-11 flex-1 bg-transparent px-3 text-sm text-white outline-none"
                  />
                  <button
                    type="button"
                    onClick={resendCode}
                    disabled={loading}
                    className="h-11 shrink-0 border-l border-[#1c3a5e] bg-[#16345c] px-4 text-[13px] font-bold text-white transition-colors hover:bg-[#1d4273] disabled:opacity-60"
                  >
                    SMS GÖNDER
                  </button>
                </div>
              </div>

              <div>
                <label className={labelCls} htmlFor="fe-smscode">
                  Doğrulama Kodu <span className="text-[#f87171]">*</span>
                </label>
                <div className="relative">
                  <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[#5f7ba3]">
                    #
                  </span>
                  <input
                    id="fe-smscode"
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    value={smsCode}
                    onChange={(e) => setSmsCode(e.target.value.replace(/\D/g, ""))}
                    placeholder="Doğrulama Kodu"
                    className={inputCls + " pl-8 tracking-[0.3em]"}
                  />
                </div>
                {errors.smsCode && (
                  <p className="mt-1 text-[12px] text-[#f87171]">{errors.smsCode}</p>
                )}
              </div>

              <div className="flex items-center justify-between text-[13px]">
                <span className={secondsLeft > 0 ? "text-[#9db4d4]" : "text-[#f87171]"}>
                  Kalan Süre : <span className="font-bold">{mmss}</span>
                </span>
                <button
                  type="button"
                  onClick={resendCode}
                  disabled={loading}
                  className="text-[#33e0f2] hover:underline disabled:opacity-50"
                >
                  Kodu Tekrar Gönder
                </button>
              </div>

              {devCode && (
                <p className="rounded-lg border border-[#e8b84b]/40 bg-[#e8b84b]/10 px-3 py-2 text-[12px] text-[#e8b84b]">
                  Demo SMS kodunuz: <span className="font-black tracking-widest">{devCode}</span>
                </p>
              )}

              {errors.form && <FormError msg={errors.form} />}

              <button
                type="submit"
                disabled={loading}
                className="flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-[#33e0f2] text-sm font-bold text-[#061224] transition-colors hover:bg-[#5feaf8] disabled:opacity-60"
              >
                {loading && <Loader2 className="size-4 animate-spin" />}
                NUMARAMI DOĞRULA
              </button>

              <button
                type="button"
                onClick={() => setStep(2)}
                className="w-full text-center text-[12.5px] text-[#7e97bd] hover:text-white"
              >
                ← Bilgilerime dön
              </button>
            </form>
          )}

          {/* ═══ GİRİŞ ═══ */}
          {!showRegister && mode === "login" && (
            <form onSubmit={submitLogin} noValidate className="space-y-3.5">
              <div>
                <label className={labelCls} htmlFor="fe-user">Kullanıcı Adı, E-posta veya Telefon</label>
                <input
                  id="fe-user"
                  type="text"
                  autoComplete="username"
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  placeholder="kullanici_adi"
                  className={inputCls}
                />
                {errors.identifier && (
                  <p className="mt-1 text-[12px] text-[#f87171]">{errors.identifier}</p>
                )}
              </div>

              <div>
                <div className="mb-1.5 flex items-center justify-between">
                  <label className={labelCls} htmlFor="fe-pass">Şifre</label>
                  <button
                    type="button"
                    onClick={() => setMode("reset")}
                    className="text-[12px] text-[#33e0f2] hover:underline"
                  >
                    Şifremi unuttum
                  </button>
                </div>
                <div className="relative">
                  <input
                    id="fe-pass"
                    type={showPassword ? "text" : "password"}
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className={inputCls + " pr-11"}
                  />
                  <button
                    type="button"
                    aria-label={showPassword ? "Şifreyi gizle" : "Şifreyi göster"}
                    onClick={() => setShowPassword((v) => !v)}
                    className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1.5 text-[#7e97bd] hover:text-white"
                  >
                    {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                  </button>
                </div>
                {errors.password && (
                  <p className="mt-1 text-[12px] text-[#f87171]">{errors.password}</p>
                )}
              </div>

              <label className="flex cursor-pointer items-center gap-2 text-[12.5px] text-[#9db4d4]">
                <input
                  type="checkbox"
                  checked={remember}
                  onChange={(e) => setRemember(e.target.checked)}
                  className="size-4 accent-[#33e0f2]"
                />
                Beni hatırla
              </label>

              {errors.form && <FormError msg={errors.form} />}

              <button
                type="submit"
                disabled={loading}
                className="flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-[#33e0f2] text-sm font-bold text-[#061224] transition-colors hover:bg-[#5feaf8] disabled:opacity-60"
              >
                {loading && <Loader2 className="size-4 animate-spin" />} GİRİŞ YAP
              </button>
            </form>
          )}

          {/* ═══ ŞİFRE SIFIRLAMA ═══ */}
          {!showRegister && mode === "reset" && (
            <form onSubmit={submitReset} noValidate className="space-y-3.5">
              <div>
                <label className={labelCls} htmlFor="fe-remail">E-posta</label>
                <input
                  id="fe-remail"
                  type="email"
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="ornek@eposta.com"
                  className={inputCls}
                />
                {errors.email && <p className="mt-1 text-[12px] text-[#f87171]">{errors.email}</p>}
              </div>
              {errors.form && <FormError msg={errors.form} />}
              <button
                type="submit"
                disabled={loading}
                className="flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-[#33e0f2] text-sm font-bold text-[#061224] transition-colors hover:bg-[#5feaf8] disabled:opacity-60"
              >
                {loading && <Loader2 className="size-4 animate-spin" />} BAĞLANTI GÖNDER
              </button>
            </form>
          )}

          {notice && (
            <p className="mt-3 flex items-start gap-2 rounded-lg border border-[#4ade80]/40 bg-[#4ade80]/10 px-3 py-2 text-[12.5px] text-[#4ade80]">
              <CheckCircle2 className="mt-0.5 size-4 shrink-0" /> {notice}
            </p>
          )}

          <p className="mt-4 flex items-center justify-center gap-1.5 text-[12px] text-[#5f7ba3]">
            <ShieldCheck className="size-3.5" /> 256-bit SSL ile korunur
          </p>
        </div>

        <p className="mt-4 text-center text-[13px] text-[#7e97bd]">
          {showRegister ? (
            <>
              Zaten üye misin?{" "}
              <button
                type="button"
                onClick={() => setMode("login")}
                className="font-semibold text-[#33e0f2] hover:underline"
              >
                Giriş Yap
              </button>
            </>
          ) : (
            <>
              Üye değil misin?{" "}
              <button
                type="button"
                onClick={() => setMode("register")}
                className="font-semibold text-[#e8b84b] hover:underline"
              >
                Hemen Üye Ol
              </button>
            </>
          )}
        </p>
      </div>

      <p className="relative mt-8 text-center text-[12px] text-[#5f7ba3]">
        © {year ?? ""} Heraklesbet · Curaçao eGaming Lisans No: 8048/JAZ2026-001 · 18+
      </p>
    </div>
  );
}

function FormError({ msg }: { msg: string }) {
  return (
    <p className="rounded-lg border border-[#f87171]/40 bg-[#f87171]/10 px-3 py-2 text-[12.5px] text-[#f87171]">
      {msg}
    </p>
  );
}
