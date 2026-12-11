"use client";

import { useCallback, useEffect, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";

/**
 * URL query tabanlı filtre durumu.
 * - values: URL'deki + varsayılan değerler (server tarafı da aynı değeri okur)
 * - set: input değişimini local taslağa yazar
 * - apply: taslağı URL'e yazar (Filtrele butonu)
 * - reset: varsayılanlara döner
 */
export function useFilters<T extends Record<string, string>>(defaults: T) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const resolve = useCallback((): T => {
    const out = { ...defaults };
    for (const key of Object.keys(defaults) as (keyof T)[]) {
      const v = searchParams.get(String(key));
      if (v !== null) out[key] = v as T[keyof T];
    }
    return out;
  }, [defaults, searchParams]);

  const [draft, setDraft] = useState<T>(resolve);

  useEffect(() => {
    setDraft(resolve());
  }, [resolve]);

  const set = useCallback(
    <K extends keyof T>(key: K, value: T[K]) =>
      setDraft((d) => ({ ...d, [key]: value })),
    [],
  );

  const push = useCallback(
    (next: T) => {
      const params = new URLSearchParams();
      for (const [k, v] of Object.entries(next)) {
        if (v && v !== (defaults as Record<string, string>)[k]) params.set(k, String(v));
      }
      const qs = params.toString();
      router.push(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
    },
    [defaults, pathname, router],
  );

  const apply = useCallback(() => push(draft), [push, draft]);

  /** Kısmi değişikliği anında URL'e yazar (sayfalama için). */
  const patch = useCallback(
    (partial: Partial<T>) => push({ ...resolve(), ...partial }),
    [push, resolve],
  );

  const reset = useCallback(() => {
    setDraft(defaults);
    push(defaults);
  }, [defaults, push]);

  return { values: draft, set, apply, reset, patch };
}
