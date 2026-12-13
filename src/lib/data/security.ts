import { createServiceClient } from "@/lib/supabase";
import { getSession } from "@/lib/auth";

/**
 * Güvenlik (2FA) (/security) veri katmanı.
 * Supabase: operator_sessions (açık oturumlar) + operators (totp, son giriş).
 * Oturum bulunamazsa / DB yoksa demo veri döner.
 */

export interface AdminSession {
  id: string;
  device: string;
  browser: string;
  ip: string;
  location: string;
  last_seen: string;
  opened_at: string;
  current: boolean;
}

export interface SecurityData {
  sessions: AdminSession[];
  totpEnabled: boolean;
  totpSecret: string | null;
  lastLoginAt: string | null;
  passwordChangedAt: string | null;
  sessionCount: number;
  isDemo: boolean;
}

/** user_agent → "Chrome 131 · Windows" gibi kısa etiket. */
function describeAgent(ua: string | null | undefined): { device: string; browser: string } {
  const s = ua ?? "";
  const browser =
    /Edg\//.test(s) ? "Edge" :
    /OPR\//.test(s) ? "Opera" :
    /Firefox\//.test(s) ? "Firefox" :
    /Chrome\//.test(s) ? "Chrome" :
    /Safari\//.test(s) ? "Safari" :
    "Bilinmeyen tarayıcı";
  const device =
    /iPhone|iPad|iPod/.test(s) ? "iOS" :
    /Android/.test(s) ? "Android" :
    /Mac OS X|Macintosh/.test(s) ? "macOS" :
    /Windows/.test(s) ? "Windows" :
    /Linux/.test(s) ? "Linux" :
    "Bilinmeyen cihaz";
  const version = (s.match(/(?:Chrome|Firefox|Edg|Version|OPR)\/(\d+)/) ?? [])[1];
  return { device, browser: version ? `${browser} ${version}` : browser };
}

const DEMO_SESSIONS: AdminSession[] = [
  {
    id: "s1",
    device: "Windows 11",
    browser: "Chrome 131",
    ip: "88.245.12.4",
    location: "İstanbul, TR",
    last_seen: "2026-12-07T14:42:00",
    opened_at: "2026-12-07T09:15:00",
    current: true,
  },
  {
    id: "s2",
    device: "iPhone 15",
    browser: "Safari 18",
    ip: "212.98.33.7",
    location: "İzmir, TR",
    last_seen: "2026-12-07T13:58:00",
    opened_at: "2026-12-06T21:04:00",
    current: false,
  },
];

export async function getSecurityData(): Promise<SecurityData> {
  const session = await getSession();
  const db = createServiceClient();

  if (db && session) {
    try {
      const [sessRes, opRes] = await Promise.all([
        db
          .from("operator_sessions")
          .select("id, device, ip, user_agent, created_at, last_seen_at")
          .eq("operator_id", session.sub)
          .is("revoked_at", null)
          .order("last_seen_at", { ascending: false })
          .limit(50),
        db
          .from("operators")
          .select("totp_enabled, totp_secret, last_login_at, updated_at")
          .eq("id", session.sub)
          .maybeSingle(),
      ]);
      if (sessRes.error) throw sessRes.error;
      if (opRes.error) throw opRes.error;

      const rows = (sessRes.data ?? []) as Array<{
        id: string;
        device: string | null;
        ip: string | null;
        user_agent: string | null;
        created_at: string;
        last_seen_at: string;
      }>;

      const sessions: AdminSession[] = rows.map((r, i) => {
        const { device, browser } = describeAgent(r.user_agent);
        return {
          id: String(r.id),
          device: r.device || device,
          browser,
          ip: r.ip ?? "—",
          location: "—",
          last_seen: String(r.last_seen_at),
          opened_at: String(r.created_at),
          current: i === 0, // en son görünen oturum bu cihaz sayılır
        };
      });

      const op = opRes.data;
      return {
        sessions,
        totpEnabled: Boolean(op?.totp_enabled),
        totpSecret: (op?.totp_secret as string | null) ?? null,
        lastLoginAt: (op?.last_login_at as string | null) ?? null,
        passwordChangedAt: (op?.updated_at as string | null) ?? null,
        sessionCount: sessions.length,
        isDemo: false,
      };
    } catch {
      // Supabase hatası → demo veriye düş
    }
  }

  return {
    sessions: DEMO_SESSIONS,
    totpEnabled: true,
    totpSecret: null,
    lastLoginAt: null,
    passwordChangedAt: null,
    sessionCount: DEMO_SESSIONS.length,
    isDemo: true,
  };
}
