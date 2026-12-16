"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Eye, EyeOff, Loader2 } from "lucide-react";
import { useTheme } from "@/components/theme-provider";
import { Sun, Moon, Monitor } from "lucide-react";

export default function LoginPage() {
  const router = useRouter();
  const { theme, setTheme } = useTheme();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [year, setYear] = useState<number | null>(null);

  useEffect(() => {
    setYear(new Date().getFullYear());
  }, []);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    // Güvenli sonraki rota (proxy'nin ?next= dönüşü dahil)
    const rawNext = new URLSearchParams(window.location.search).get("next");
    const next =
      rawNext && rawNext.startsWith("/") && !rawNext.startsWith("//") && !rawNext.startsWith("/login")
        ? rawNext
        : "/";
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, password }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data?.error ?? "Giriş başarısız. Bilgilerinizi kontrol edin.");
        return;
      }
      if (data?.twoFactor) {
        // 2FA adımı — kod ekranına yönlendir
        router.push(`/login/2fa?next=${encodeURIComponent(next)}`);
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
          <h1 className="text-2xl font-semibold tracking-tight text-fg">
            Yönetim paneline giriş
          </h1>
          <p className="mt-1.5 text-sm text-fg-muted">Operatör hesabınızla devam edin.</p>

          <form onSubmit={onSubmit} className="mt-8 space-y-4">
            <div>
              <label
                htmlFor="username"
                className="mb-1.5 block text-[13px] font-medium text-fg-secondary"
              >
                Kullanıcı adı veya e-posta
              </label>
              <input
                id="username"
                name="username"
                required
                autoComplete="username"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                className="h-10 w-full rounded-lg border border-line bg-surface px-3 text-sm text-fg outline-none transition-colors placeholder:text-fg-faint focus:border-primary focus:ring-2 focus:ring-primary-ring"
                placeholder="operatör adı"
              />
            </div>

            <div>
              <label
                htmlFor="password"
                className="mb-1.5 block text-[13px] font-medium text-fg-secondary"
              >
                Şifre
              </label>
              <div className="relative">
                <input
                  id="password"
                  name="password"
                  type={showPassword ? "text" : "password"}
                  required
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="h-10 w-full rounded-lg border border-line bg-surface px-3 pr-10 text-sm text-fg outline-none transition-colors placeholder:text-fg-faint focus:border-primary focus:ring-2 focus:ring-primary-ring"
                  placeholder="••••••••"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? "Şifreyi gizle" : "Şifreyi göster"}
                  className="absolute right-1 top-1/2 -translate-y-1/2 rounded-md p-2 text-fg-subtle hover:bg-fill-2"
                >
                  {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                </button>
              </div>
            </div>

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
              disabled={loading}
              className="flex h-10 w-full items-center justify-center gap-2 rounded-lg bg-primary text-sm font-semibold text-primary-fg transition-colors hover:bg-primary-hover disabled:opacity-60"
            >
              {loading && <Loader2 className="size-4 animate-spin" />}
              Giriş yap
            </button>

            <p className="text-[12.5px] leading-relaxed text-fg-muted">
              2FA açık hesaplarda ikinci adımda doğrulama kodu istenir.
            </p>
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
            Yönetim paneline
            <br />
            giriş yapın
          </h2>
          <p className="mt-4 text-sm leading-relaxed text-sidebar-fg-muted">
            Erişim yalnızca yetkili operatörler içindir. Tüm işlemler kayıt altına alınır.
          </p>
        </div>

        <div className="relative flex items-center justify-between">
          <span className="text-[12.5px] text-sidebar-fg-muted">
            © {year ?? ""} Heraklesbet
          </span>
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
