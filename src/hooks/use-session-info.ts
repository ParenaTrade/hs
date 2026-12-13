"use client";

import { useEffect, useState } from "react";

export interface SessionInfo {
  username: string;
  displayName: string;
  email: string | null;
  role: string;
  roleLabel: string;
  team: string;
  onlineCount: number;
}

const FALLBACK: SessionInfo = {
  username: "",
  displayName: "",
  email: null,
  role: "",
  roleLabel: "Operatör",
  team: "",
  onlineCount: 0,
};

/**
 * Operatör oturum bilgisi + canlı çevrimiçi üye sayısı.
 * /api/admin/session'dan yükler; hata/alınmazsa sessizce boş döner.
 */
export function useSessionInfo(): SessionInfo | null {
  const [info, setInfo] = useState<SessionInfo | null>(null);

  useEffect(() => {
    let alive = true;
    fetch("/api/admin/session")
      .then((res) => (res.ok ? res.json() : null))
      .then((payload) => {
        if (alive && payload) setInfo({ ...FALLBACK, ...payload });
      })
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, []);

  return info;
}

/** "Akın DOGRU" → "AD", "akin" → "AK" */
export function initialsOf(name: string): string {
  const parts = name.trim().split(/[\s._-]+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0]!.slice(0, 2).toUpperCase();
  return ((parts[0]![0] ?? "") + (parts[1]![0] ?? "")).toUpperCase();
}
