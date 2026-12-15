import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { decodeSession } from "@/lib/auth";

/**
 * Next.js 16 Proxy (eski middleware) — oturum koruması.
 * - /login ve /api/auth hariç tüm rotalar oturum ister.
 * - Geçersiz/eksik cookie → /login'e yönlendirir.
 * - Optimistic check: tam yetki doğrulama sayfa içinde yapılır.
 */
export function proxy(request: NextRequest) {
  const { pathname } = request.url ? new URL(request.url) : request.nextUrl;

  // Madde 1: Kök adres (/) doğrudan oyuncu ana sayfasına açılır.
  // Operatör oturumu varsa istisna: admin Panel (/) panel iskeletiyle açılır.
  if (pathname === "/") {
    const operator = decodeSession(request.cookies.get("backoffice-session")?.value);
    if (!operator) {
      return NextResponse.redirect(new URL("/front", request.url));
    }
  }

  const isPublic =
    pathname.startsWith("/login") ||
    pathname.startsWith("/api/auth") ||
    pathname.startsWith("/api/diag") ||
    // Oyuncu ön yüzü içeriği (/front) — herkese açık
    pathname.startsWith("/api/front") ||
    // Oyuncu (üye) uçları — kayıt, giriş, SMS doğrulama
    pathname.startsWith("/api/member") ||
    pathname.startsWith("/_next") ||
    pathname === "/favicon.ico" ||
    // Oyuncu ön yüzü (/front) ve marka görselleri oturum istemez
    pathname.startsWith("/front") ||
    pathname.startsWith("/heraklesbet");

  if (isPublic) return NextResponse.next();

  const session = decodeSession(request.cookies.get("backoffice-session")?.value);
  if (!session) {
    const loginUrl = new URL("/login", request.url);
    loginUrl.searchParams.set("next", pathname);
    return NextResponse.redirect(loginUrl);
  }

  // İstek başlıklarına operatör bilgisini geçir (sunucu tarafı sayfalarda kullanılabilir)
  const headers = new Headers(request.headers);
  headers.set("x-operator-id", session.sub);
  headers.set("x-operator-team", session.team);
  return NextResponse.next({ request: { headers } });
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
