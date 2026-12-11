"use client";

import { useEffect, useState } from "react";
import { DEFAULT_LOGO, FRONT_CONTENT_KEY, isVideoLogo, loadFrontContent } from "@/lib/front-content";

/**
 * Heraklesbet markası — Site İçeriği'nden yüklenen logoyu gösterir.
 * Varsayılan: şeffaf arka planlı neon logo videosu (WebM alpha + MP4 yedek).
 * Admin'den görsel yüklenirse görsel, hiç logo yoksa/hata olursa metin logo kullanılır.
 */
export function Wordmark({ className = "text-xl" }: { className?: string }) {
  const [logo, setLogo] = useState<string>("");
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
    setLogo(loadFrontContent().logo ?? "");
    const onStorage = (e: StorageEvent) => {
      if (e.key === FRONT_CONTENT_KEY) {
        setFailed(false);
        setLogo(loadFrontContent().logo ?? "");
      }
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  if (logo && !failed) {
    const mediaClass = `${className} w-auto max-w-[320px] object-contain object-left`;

    if (isVideoLogo(logo)) {
      const isDefaultVideo = logo === DEFAULT_LOGO;
      const isWebm = /\.webm(\?|$)/i.test(logo) || logo.startsWith("data:video/webm");

      return (
        <video
          autoPlay
          loop
          muted
          playsInline
          preload="auto"
          aria-label="Heraklesbet"
          // Kaynak (video) hatalarında: yalnızca video elementinin kendisi
          // hataya düştüyse metin logoya düş (<source> hatalarında değil).
          onError={(e) => {
            const v = e.currentTarget;
            if (v.tagName === "VIDEO" && v.error) setFailed(true);
          }}
          className={mediaClass}
          // MP4 yedeğinde koyu video zemini sayfa zeminine karışsın.
          style={{ height: "2.3em", mixBlendMode: "screen" }}
        >
          {isDefaultVideo ? (
            // Varsayılan logo: siyah zeminli MP4. `mix-blend-mode: screen`
            // siyahı sayfa zeminine karıştırır → şeffaf görünüm.
            <source src="/heraklesbet/logo.mp4" type="video/mp4" />
          ) : (
            <source src={logo} type={isWebm ? "video/webm" : "video/mp4"} />
          )}
        </video>
      );
    }

    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={logo}
        alt="Heraklesbet"
        onError={() => setFailed(true)}
        className={mediaClass}
        style={{ height: "2em" }}
      />
    );
  }

  return (
    <span
      className={`${className} font-black tracking-tight`}
      style={{ fontFamily: "Georgia, 'Times New Roman', serif" }}
    >
      <span style={{ color: "#f0c860", textShadow: "0 1px 6px rgba(232,184,75,.35)" }}>HERAKLES</span>
      <span style={{ color: "#33e0f2", textShadow: "0 1px 6px rgba(51,224,242,.35)" }}>BET</span>
    </span>
  );
}
