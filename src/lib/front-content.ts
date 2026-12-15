// Heraklesbet oyuncu ön yüzü içerik modeli — istemci taraflı depolama + hook.
// Saf tipler/varsayılanlar front-content-core.ts'dedir (sunucu oradan import eder).

import { useCallback, useEffect, useState } from "react";
import {
  defaultFrontContent,
  mergeFrontContent,
  type FrontContent,
} from "@/lib/front-content-core";
import { mergeSiteHome, type SiteHome } from "@/lib/site-home";

export * from "@/lib/front-content-core";
export * from "@/lib/site-home";

/* ── Kalıcı depolama — DB (settings.site_content) + yerel önbellek ──── */

export const FRONT_CONTENT_KEY = "hb_front_content_v2";

/** localStorage önbelleği (çevrimdışı yedek — asıl kayıt settings tablosunda). */
export function loadFrontContent(): FrontContent {
  if (typeof window === "undefined") return defaultFrontContent();
  try {
    const raw = window.localStorage.getItem(FRONT_CONTENT_KEY);
    if (!raw) return defaultFrontContent();
    return mergeFrontContent(JSON.parse(raw) as Partial<FrontContent>);
  } catch {
    return defaultFrontContent();
  }
}

export function saveFrontContent(content: FrontContent): boolean {
  if (typeof window === "undefined") return false;
  try {
    window.localStorage.setItem(FRONT_CONTENT_KEY, JSON.stringify(content));
    return true;
  } catch {
    return false; // kota dolu olabilir
  }
}

/** Sunucudan (settings.site_content) içeriği çeker; başarısızsa yerel önbelleğe döner. */
export async function fetchFrontContent(): Promise<FrontContent> {
  try {
    const res = await fetch("/api/front/content", { cache: "no-store" });
    if (res.ok) {
      const data = (await res.json()) as Partial<FrontContent>;
      return mergeFrontContent(data);
    }
  } catch {
    /* ağ hatası → yerel önbellek */
  }
  return loadFrontContent();
}

/** Anasayfa: açılışta DB'den yükler, diğer sekmeden gelen kaydı dinler. */
export function useFrontContent(): [FrontContent, (c: FrontContent) => void] {
  const [content, setContent] = useState<FrontContent>(defaultFrontContent);

  useEffect(() => {
    let alive = true;
    void fetchFrontContent().then((c) => {
      if (alive) setContent(c);
    });
    const onStorage = (e: StorageEvent) => {
      if (e.key === FRONT_CONTENT_KEY) setContent(loadFrontContent());
    };
    window.addEventListener("storage", onStorage);
    return () => {
      alive = false;
      window.removeEventListener("storage", onStorage);
    };
  }, []);

  const save = useCallback((next: FrontContent) => {
    setContent(next);
    saveFrontContent(next);
  }, []);

  return [content, save];
}

/* ── Anasayfa ayarları (settings.site_home) ─────────────────────────── */

/** /front anasayfa ayarlarını çeker; hata durumunda varsayılan (bakım kapalı) — erişim kesilmesin. */
export async function fetchFrontHome(): Promise<SiteHome> {
  try {
    const res = await fetch("/api/front/home", { cache: "no-store" });
    if (res.ok) return mergeSiteHome(await res.json());
  } catch {
    /* fail-open: bakım modu varsayılan olarak kapalı */
  }
  return mergeSiteHome(null);
}

/** Anasayfa ayarları — kabuk (bakım modu) ve ana sayfa (pop-up/giriş modalı) kullanır. */
export function useFrontHome(): SiteHome {
  const [home, setHome] = useState<SiteHome>(() => mergeSiteHome(null));

  useEffect(() => {
    let alive = true;
    void fetchFrontHome().then((h) => {
      if (alive) setHome(h);
    });
    return () => {
      alive = false;
    };
  }, []);

  return home;
}
