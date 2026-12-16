"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Loader2, ShieldCheck } from "lucide-react";
import { useTheme } from "@/components/theme-provider";
import { Sun, Moon, Monitor } from "lucide-react";

/** Güvenli sonraki rota: yalnızca kök-ilişkili iç rotalar. */
function safeNext(raw: string | null): string {
  if (raw && raw.startsWith("/") && !raw.startsWith("//") && !raw.startsWith("/login")) {
    return raw;
  }
  return "/";
}

export default function TwoFactorPage() {
  const router = useRouter();
  const { theme, setTheme } = useTheme();
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [next, setNext] = useState("/");
  const [year, setYear] = useState<number | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setNext(safeNext(new URLSearchParams(window.location.search).get("next")));
    setYear(new Date().getFullYear()); // prerender'da `new Date()` kullanılmamalı
    inputRef.current?.focus();
  }, []);

  async function submit(value: string) {
    if (value.length !== 6 || loading) return;
    setError(null);
    setLoading(true);
    try {
      const res = await fetch("/api/auth/2fa", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: value }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data?.error ?? "Doğrulama başarısız. Tekrar deneyin.");
        setCode("");
        inputRef.current?.focus();
        return;
      }
      router.push(next);
      router.refresh();
    } catch {
      setError("Bağlantı hatası. Tekrar deneyin.");
    } finally {
      setLoading(false);
    }
  }

  function onChange(v: string) {
    const digits = v.replace(/\D/g, "").slice(0, 6);
    setCode(digits);
    setError(null);
    if (digits.length === 6) void submit(digits);
  }

  return (
    <div className="grid min-h-screen lg:grid-cols-[minmax(0,440px)_1fr]">
      {/* Form kolonu */}
      <div className="flex flex-col bg-surface px-6 py-8 sm:px-12">
        <div className="flex items-center gap-2.5">
          <span className="flex size-9 items-center justify-center rounded-lg bg-primary text-base font-bold text-primary-fg">
            L
          </span>
          <div className="leading-none">
            <div className="text-[15px] font-semibold tracking-tight text-fg">Heraklesbet</div>
            <div className="mt-1 text-[11px] font-semibold tracking-[0.18em] text-fg-muted">
              ADMİN
            </div>
          </div>
        </div>

        <div className="flex flex-1 flex-col justify-center py-10">
          <span className="mb-4 flex size-11 items-center justify-center rounded-xl bg-primary/10 text-primary">
            <ShieldCheck className="size-6" />
          </span>
          <h1 className="text-2xl font-semibold tracking-tight text-fg">
            İki faktörlü doğrulama
          </h1>
          <p className="mt-1.5 text-sm text-fg-muted">
            Uygulamanızdaki 6 haneli doğrulama kodunu girin.
          </p>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              void submit(code);
            }}
            className="mt-8 space-y-4"
          >
            <input
              ref={inputRef}
              id="totp-code"
              name="code"
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={6}
              required
              value={code}
              onChange={(e) => onChange(e.target.value)}
              placeholder="000000"
              aria-label="Doğrulama kodu"
              className="h-14 w-full rounded-lg border border-line bg-surface px-4 text-center text-2xl font-bold tracking-[0.5em] text-fg outline-none transition-colors placeholder:text-fg-faint focus:border-primary focus:ring-2 focus:ring-primary-ring"
            />

            {error && (
              <div
                role="alert"
                className="rounded-lg bg-danger-soft px-3 py-2.5 text-[13px] text-danger"
              >
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading || code.length !== 6}
              className="flex h-10 w-full items-center justify-center gap-2 rounded-lg bg-primary text-sm font-semibold text-primary-fg transition-colors hover:bg-primary-hover disabled:opacity-60"
            >
              {loading && <Loader2 className="size-4 animate-spin" />}
              Doğrula ve giriş yap
            </button>

            <div className="flex items-center justify-between text-[12.5px]">
              <Link href="/login" className="text-fg-muted transition-colors hover:text-fg">
                ← Geri dön
              </Link>
              <span className="text-fg-faint">Kod 30 saniyede bir yenilenir</span>
            </div>
          </form>
        </div>
      </div>

      {/* Marka kolonu */}
      <div className="relative hidden flex-col justify-between overflow-hidden bg-sidebar p-12 text-sidebar-fg lg:flex">
        <div
          className="pointer-events-none absolute inset-0 opacity-40"
          style={{
            background:
              "radial-gradient(60% 50% at 80% 10%, #007f4a33 0%, transparent 70%), radial-gradient(50% 40% at 10% 90%, #00a3aa22 0%, transparent 70%)",
          }}
        />
        <div className="relative flex items-center gap-2 self-end">
          <span className="flex size-8 items-center justify-center rounded-lg bg-primary text-sm font-bold text-primary-fg">
            L
          </span>
          <span className="text-sm font-medium">Heraklesbet</span>
        </div>

        <div className="relative max-w-md">
          <div className="mb-6 inline-flex items-center gap-2 rounded-full bg-sidebar-active px-3 py-1 text-[12px] font-medium text-sidebar-fg">
            <span className="size-1.5 rounded-full bg-success" />
            Operatör erişimi
          </div>
          <h2 className="text-3xl font-semibold tracking-tight">
            Güvenli giriş
            <br />
            doğrulaması
          </h2>
          <p className="mt-4 text-sm leading-relaxed text-sidebar-fg-muted">
            Hesabınızda iki faktörlü doğrulama etkin. Kod, kayıtlı
            doğrulama uygulamanızdan alınır.
          </p>
        </div>

        <div className="relative flex items-center justify-between">
          <span className="text-[12.5px] text-sidebar-fg-muted">© {year} Heraklesbet</span>
          <div
            role="radiogroup"
            aria-label="Tema"
            className="flex items-center gap-1 rounded-lg bg-sidebar-2 p-1"
          >
            {(
              [
                ["light", Sun, "Açık"],
                ["dark", Moon, "Koyu"],
                ["system", Monitor, "Sistem"],
              ] as const
            ).map(([value, Icon, label]) => (
              <button
                key={value}
                role="radio"
                aria-checked={theme === value}
                aria-label={label}
                onClick={() => setTheme(value)}
                className={`rounded-md p-1.5 transition-colors ${
                  theme === value ? "bg-sidebar-active text-white" : "text-sidebar-fg-muted"
                }`}
              >
                <Icon className="size-3.5" />
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
