"use client";

import { useState } from "react";
import { kycFileName, kycImageUrl } from "@/lib/kyc";

/**
 * KYC belgesi önizlemesi.
 * - Eski kayıtlar (data:) doğrudan gösterilir.
 * - Storage kayıtları oturum korumalı uç noktadan yüklenir.
 * - Yüklenemezse (silinmiş/demo kayıt) kısa dosya adıyla geri düşer.
 */
export function KycImage({
  path,
  className = "max-h-[420px] w-auto max-w-full object-contain",
  endpoint,
}: {
  path: string;
  className?: string;
  endpoint?: string;
}) {
  const [failed, setFailed] = useState(false);

  if (failed) {
    return (
      <div className="flex flex-col items-center gap-1 px-4 text-center">
        <span className="text-[13px] text-fg-muted">Önizleme görüntülenemiyor</span>
        <code className="break-all font-mono text-[11.5px] text-fg-faint">{kycFileName(path)}</code>
      </div>
    );
  }

  return (
    // eslint-disable-next-line @next/next/no-img-element -- imzalı URL dinamik, next/image sınırlı
    <img
      src={kycImageUrl(path, endpoint)}
      alt="KYC belgesi"
      className={className}
      onError={() => setFailed(true)}
    />
  );
}
