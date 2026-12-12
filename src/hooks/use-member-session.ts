"use client";

// Oyuncu oturum durumu — /front sayfalarında "Hemen Oyna" gibi
// oturum gerektiren aksiyonları yönlendirir.

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";

export interface MemberSessionInfo {
  id: string;
  username: string;
  balance: number;
  phoneVerified: boolean;
}

interface State {
  /** Yükleniyor mu? (ilk istek henüz dönmedi) */
  loading: boolean;
  /** Oturum var mı */
  authed: boolean;
  member: MemberSessionInfo | null;
}

export function useMemberSession(): State & { refresh: () => void } {
  const [state, setState] = useState<State>({ loading: true, authed: false, member: null });

  const refresh = useCallback(() => {
    fetch("/api/member/me", { cache: "no-store" })
      .then(async (res) => {
        if (res.status === 401) {
          setState({ loading: false, authed: false, member: null });
          return;
        }
        const data = await res.json();
        if (data.ok && data.member) {
          setState({
            loading: false,
            authed: true,
            member: {
              id: data.member.id,
              username: data.member.username,
              balance: Number(data.member.balance ?? 0),
              phoneVerified: Boolean(data.member.phoneVerified),
            },
          });
        } else {
          setState({ loading: false, authed: false, member: null });
        }
      })
      .catch(() => setState({ loading: false, authed: false, member: null }));
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  return { ...state, refresh };
}

/**
 * Oyun başlatma yönlendirmesi.
 * - Oturum yoksa → /front/login (giriş sayfası)
 * - Oturum varsa → oyunun kendi rotası
 */
export function playRedirect(authed: boolean, href: string, loginHref = "/front/login"): string {
  return authed ? href : loginHref;
}

/**
 * "Hemen Oyna / Oyna / Masaya Katıl" tıklaması için oturum kapısı.
 * Üye girişliyse `onStart` çalışır; değilse giriş sayfasına yönlendirir.
 * Madde: Slot/Canlı Casino oyunları oturum gerektirir.
 */
export function usePlayGate(): {
  loading: boolean;
  authed: boolean;
  /** true = oyun başlatılabilir, false = giriş sayfasına yönlendirildi. */
  allow: (onStart?: () => void) => boolean;
} {
  const { loading, authed } = useMemberSession();
  const router = useRouter();

  const allow = (onStart?: () => void) => {
    if (loading) return false;
    if (!authed) {
      router.push("/front/login");
      return false;
    }
    onStart?.();
    return true;
  };

  return { loading, authed, allow };
}
