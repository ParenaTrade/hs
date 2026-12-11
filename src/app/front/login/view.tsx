"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Eye, EyeOff, Loader2, ShieldCheck, ArrowLeft, CheckCircle2 } from "lucide-react";
import { Wordmark } from "@/components/wordmark";

type Mode = "login" | "register" | "reset";

interface Errors {
  [key: string]: string | undefined;
}

const inputCls =
  "h-11 w-full rounded-lg border border-[#1c3a5e] bg-[#0a1a30] px-3.5 text-sm text-white outline-none transition-colors placeholder:text-[#5f7ba3] focus:border-[#33e0f2] focus:ring-2 focus:ring-[#33e0f2]/25";

const labelCls = "mb-1.5 block text-[13px] font-medium text-[#9db4d4]";

export function LoginView() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const rawMode = searchParams.get("mode");
  const mode: Mode = rawMode === "register" ? "register" : rawMode === "reset" ? "reset" : "login";

  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [password2, setPassword2] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [remember, setRemember] = useState(true);
  const [terms, setTerms] = useState(false);
  const [errors, setErrors] = useState<Errors>({});
  const [loading, setLoading] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [year, setYear] = useState<number | null>(null);

  useEffect(() => {
    setYear(new Date().getFullYear());
    setErrors({});
    setNotice(null);
  }, [mode]);

  const setMode = (m: Mode) => {
    router.replace(m === "login" ? "/front/login" : `/front/login?mode=${m}`);
  };

  function validate(): boolean {
    const e: Errors = {};
    if (mode === "reset") {
      if (!email.trim()) e.email = "E-posta adresi zorunludur.";
      else if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim())) e.email = "Geçerli bir e-posta girin.";
    } else if (mode === "register") {
      if (!username.trim()) e.username = "Kullanıcı adı zorunludur.";
      else if (username.trim().length < 3) e.username = "Kullanıcı adı en az 3 karakter olmalı.";
      if (!email.trim()) e.email = "E-posta zorunludur.";
      else if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim())) e.email = "Geçerli bir e-posta girin.";
      if (!phone.trim()) e.phone = "Telefon zorunludur.";
      else if (!/^(\+90|0)?\s?5\d{2}[\s-]?\d{3}[\s-]?\d{2}[\s-]?\d{2}$/.test(phone.trim()))
        e.phone = "Geçerli bir cep telefonu girin (05xx xxx xx xx).";
      if (!password) e.password = "Şifre zorunludur.";
      else if (password.length < 6) e.password = "Şifre en az 6 karakter olmalı.";
      if (!password2) e.password2 = "Şifre tekrarı zorunludur.";
      else if (password !== password2) e.password2 = "Şifreler eşleşmiyor.";
      if (!terms) e.terms = "18 yaşından büyük olduğunuzu onaylamanız gerekir.";
    } else {
      if (!username.trim()) e.username = "Kullanıcı adı veya e-posta zorunludur.";
      if (!password) e.password = "Şifre zorunludur.";
      else if (password.length < 4) e.password = "Şifre en az 4 karakter olmalı.";
    }
    setErrors(e);
    return Object.keys(e).length === 0;
  }

  async function onSubmit(ev: React.FormEvent) {
    ev.preventDefault();
    setNotice(null);
    if (!validate()) return;
    setLoading(true);
    try {
      // Demo: doğrulama başarılıysa giriş/üyelik simüle edilir (Supabase sonrası gerçek API)
      await new Promise((r) => window.setTimeout(r, 600));
      if (mode === "reset") {
        setNotice(`Şifre sıfırlama bağlantısı ${email} adresine gönderildi (demo).`);
        setLoading(false);
        return;
      }
      setNotice(mode === "register" ? "Üyeliğiniz oluşturuluyor…" : "Giriş yapılıyor…");
      window.setTimeout(() => router.push("/front"), 700);
    } catch {
      setErrors({ form: "Bağlantı hatası, tekrar deneyin." });
      setLoading(false);
    }
  }

  return (
    <div
      className="relative flex min-h-screen flex-col items-center justify-center bg-[#0a1a30] px-4 py-10 text-white"
      style={{ fontFamily: "var(--font-pf)" }}
    >
      {/* Arka plan parıltısı */}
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

      <div className="relative w-full max-w-[420px]">
        {/* Logo */}
        <div className="mb-5 flex flex-col items-center gap-1">
          <Wordmark className="text-[30px]" />
          <span className="text-[12px] tracking-[0.35em] text-[#7e97bd]">CASİNO OYUNLARI</span>
        </div>

        {/* Kart */}
        <div className="rounded-2xl border border-[#1c3a5e] bg-[#0d2142]/95 p-6 shadow-[0_20px_60px_rgba(0,0,0,.45)] backdrop-blur">
          {/* Mod sekmeleri */}
          {mode !== "reset" && (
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

          <h1 className="mb-1 text-lg font-black">
            {mode === "register" ? "Üyelik Oluştur" : mode === "reset" ? "Şifre Sıfırla" : "Tekrar Hoş Geldiniz"}
          </h1>
          <p className="mb-4 text-[13px] text-[#7e97bd]">
            {mode === "register"
              ? "Birkaç adımda Heraklesbet üyesi olun."
              : mode === "reset"
                ? "E-postanıza şifre sıfırlama bağlantısı gönderelim."
                : "Hesabına giriş yap ve kazanmaya başla."}
          </p>

          <form onSubmit={onSubmit} noValidate className="space-y-3.5">
            {mode === "reset" ? (
              <div>
                <label className={labelCls} htmlFor="fe-email">E-posta</label>
                <input
                  id="fe-email"
                  type="email"
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="ornek@eposta.com"
                  className={inputCls}
                />
                {errors.email && <p className="mt-1 text-[12px] text-[#f87171]">{errors.email}</p>}
              </div>
            ) : (
              <>
                <div>
                  <label className={labelCls} htmlFor="fe-user">
                    Kullanıcı Adı{mode === "login" ? " veya E-posta" : ""}
                  </label>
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

                {mode === "register" && (
                  <>
                    <div>
                      <label className={labelCls} htmlFor="fe-email">E-posta</label>
                      <input
                        id="fe-email"
                        type="email"
                        autoComplete="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="ornek@eposta.com"
                        className={inputCls}
                      />
                      {errors.email && <p className="mt-1 text-[12px] text-[#f87171]">{errors.email}</p>}
                    </div>
                    <div>
                      <label className={labelCls} htmlFor="fe-phone">Cep Telefonu</label>
                      <input
                        id="fe-phone"
                        type="tel"
                        autoComplete="tel"
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        placeholder="05xx xxx xx xx"
                        className={inputCls}
                      />
                      {errors.phone && <p className="mt-1 text-[12px] text-[#f87171]">{errors.phone}</p>}
                    </div>
                  </>
                )}

                <div>
                  <div className="mb-1.5 flex items-center justify-between">
                    <label className={labelCls} htmlFor="fe-pass">Şifre</label>
                    {mode === "login" && (
                      <button
                        type="button"
                        onClick={() => setMode("reset")}
                        className="text-[12px] text-[#33e0f2] hover:underline"
                      >
                        Şifremi unuttum
                      </button>
                    )}
                  </div>
                  <div className="relative">
                    <input
                      id="fe-pass"
                      type={showPassword ? "text" : "password"}
                      autoComplete={mode === "register" ? "new-password" : "current-password"}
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
                  {errors.password && <p className="mt-1 text-[12px] text-[#f87171]">{errors.password}</p>}
                </div>

                {mode === "register" && (
                  <div>
                    <label className={labelCls} htmlFor="fe-pass2">Şifre Tekrar</label>
                    <input
                      id="fe-pass2"
                      type="password"
                      autoComplete="new-password"
                      value={password2}
                      onChange={(e) => setPassword2(e.target.value)}
                      placeholder="••••••••"
                      className={inputCls}
                    />
                    {errors.password2 && <p className="mt-1 text-[12px] text-[#f87171]">{errors.password2}</p>}
                  </div>
                )}
              </>
            )}

            {mode === "login" && (
              <label className="flex cursor-pointer items-center gap-2 text-[12.5px] text-[#9db4d4]">
                <input
                  type="checkbox"
                  checked={remember}
                  onChange={(e) => setRemember(e.target.checked)}
                  className="size-4 accent-[#33e0f2]"
                />
                Beni hatırla
              </label>
            )}

            {mode === "register" && (
              <div>
                <label className="flex cursor-pointer items-start gap-2 text-[12.5px] text-[#9db4d4]">
                  <input
                    type="checkbox"
                    checked={terms}
                    onChange={(e) => setTerms(e.target.checked)}
                    className="mt-0.5 size-4 accent-[#e8b84b]"
                  />
                  <span>
                    18 yaşından büyük olduğumu, <span className="text-[#33e0f2]">Kullanım Şartları</span> ve{" "}
                    <span className="text-[#33e0f2]">Gizlilik Politikası</span>&apos;nı kabul ediyorum.
                  </span>
                </label>
                {errors.terms && <p className="mt-1 text-[12px] text-[#f87171]">{errors.terms}</p>}
              </div>
            )}

            {errors.form && (
              <p className="rounded-lg border border-[#f87171]/40 bg-[#f87171]/10 px-3 py-2 text-[12.5px] text-[#f87171]">
                {errors.form}
              </p>
            )}

            <button
              type="submit"
              disabled={loading}
              className="flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-[#33e0f2] text-sm font-bold text-[#061224] transition-colors hover:bg-[#5feaf8] disabled:opacity-60"
            >
              {loading && <Loader2 className="size-4 animate-spin" />}
              {mode === "register" ? "Üyeliği Oluştur" : mode === "reset" ? "Bağlantı Gönder" : "Giriş Yap"}
            </button>
          </form>

          {notice && (
            <p className="mt-3 flex items-start gap-2 rounded-lg border border-[#4ade80]/40 bg-[#4ade80]/10 px-3 py-2 text-[12.5px] text-[#4ade80]">
              <CheckCircle2 className="mt-0.5 size-4 shrink-0" /> {notice}
            </p>
          )}

          <p className="mt-4 flex items-center justify-center gap-1.5 text-[12px] text-[#5f7ba3]">
            <ShieldCheck className="size-3.5" /> 256-bit SSL ile korunur · Demo giriş: herhangi bir değer
          </p>
        </div>

        {/* Alt ipuçları */}
        <p className="mt-4 text-center text-[13px] text-[#7e97bd]">
          {mode === "register" ? (
            <>
              Zaten üye misin?{" "}
              <button type="button" onClick={() => setMode("login")} className="font-semibold text-[#33e0f2] hover:underline">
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
