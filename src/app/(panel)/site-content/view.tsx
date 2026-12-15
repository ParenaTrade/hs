"use client";

import { useEffect, useRef, useState } from "react";
import { ChevronRight, Globe, Plus, Trash2, Upload, ExternalLink, Loader2 } from "lucide-react";
import { PageHeader } from "@/components/ui/page-header";
import { Badge } from "@/components/ui/badge";
import { Segment } from "@/components/ui/segment";
import { SettingsCard, Field, TextInput, TextArea, Select, Toggle, SaveBar } from "@/components/ui/settings";
import { useToast } from "@/components/ui/toast";
import {
  DEFAULT_LOGO,
  ICON_OPTIONS,
  PRESET_IMAGES,
  fetchFrontContent,
  isVideoLogo,
  readImageFile,
  saveFrontContent,
  type FrontContent,
  type FrontInfoPage,
} from "@/lib/front-content";

interface Slide {
  id: string;
  scope: "WEB" | "MOBİL";
  href: string;
  alt: string;
  order: number;
  required: boolean;
  /** Yüklenmiş görsel (data URL) — varsa satırda önizlenir. */
  image?: string;
}

const INITIAL_SLIDES: Slide[] = [
  { id: "sl1", scope: "WEB", href: "/promosyon/hosgeldin", alt: "Hoş Geldin Bonusu", order: 10, required: true },
  { id: "sl2", scope: "WEB", href: "/promosyon/casino-kayip", alt: "Casino Kayıp İadesi", order: 20, required: false },
  { id: "sl3", scope: "MOBİL", href: "/turnuva/aralik", alt: "Aralık Turnuvası", order: 30, required: false },
  { id: "sl4", scope: "WEB", href: "/spor/ozel", alt: "Spora Özel %30", order: 40, required: false },
];

const TABS = [
  { value: "front", label: "Oyuncu Ana Sayfa (/front)" },
  { value: "info", label: "Hakkımızda Sayfaları" },
  { value: "home", label: "Anasayfa" },
  { value: "popup", label: "Açılış Pop-up'ları" },
  { value: "matches", label: "Öne Çıkan Maçlar" },
  { value: "header", label: "Header Linkleri" },
  { value: "footer", label: "Footer Linkleri" },
  { value: "footer-text", label: "Footer Metinleri" },
  { value: "affiliate", label: "Ortaklık Sayfası" },
  { value: "vip", label: "VIP Kulübü" },
];

function HomeTab() {
  const toast = useToast();
  const [slides, setSlides] = useState(INITIAL_SLIDES);
  const [loginModal, setLoginModal] = useState(true);
  const [maintenance, setMaintenance] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const [uploadId, setUploadId] = useState<string | null>(null);

  // Kayıtlı anasayfa ayarlarını DB'den (settings.site_home) yükle.
  useEffect(() => {
    void (async () => {
      try {
        const res = await fetch("/api/admin/settings?key=site_home", { cache: "no-store" });
        if (!res.ok) return;
        const data = (await res.json()) as { value?: Record<string, unknown> | null };
        const v = data.value;
        if (!v || typeof v !== "object") return;
        if (Array.isArray(v.slides)) setSlides(v.slides as Slide[]);
        if (typeof v.loginModal === "boolean") setLoginModal(v.loginModal);
        if (typeof v.maintenance === "boolean") setMaintenance(v.maintenance);
      } catch {
        /* kayıt yoksa/erişilemiyorsa varsayılan kalır */
      }
    })();
  }, []);

  const handleSave = async (): Promise<boolean> => {
    try {
      const res = await fetch("/api/admin/settings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "save",
          key: "site_home",
          value: { slides, loginModal, maintenance, updatedAt: Date.now() },
        }),
      });
      const out = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string };
      if (!res.ok || out.error) {
        toast.error(out.error ?? "Kaydedilemedi.");
        return false;
      }
      return true;
    } catch {
      toast.error("Kaydedilemedi — ağ hatası.");
      return false;
    }
  };

  const pickFile = (id: string) => {
    setUploadId(id);
    fileRef.current?.click();
  };

  const onFile = async () => {
    const file = fileRef.current?.files?.[0];
    if (file && uploadId) {
      try {
        const src = await readImageFile(file, 1200, "image/webp", 0.85);
        setSlides((prev) => prev.map((s) => (s.id === uploadId ? { ...s, image: src } : s)));
        toast.success(`“${file.name}” yüklendi — kaydetmek için “Değiştir”e basın.`);
      } catch (ex) {
        toast.error(ex instanceof Error ? ex.message : "Görsel yüklenemedi.");
      }
    }
    setUploadId(null);
    if (fileRef.current) fileRef.current.value = "";
  };

  const updateSlide = (id: string, patch: Partial<Slide>) =>
    setSlides((prev) => prev.map((s) => (s.id === id ? { ...s, ...patch } : s)));

  const addSlide = () => {
    const order = (slides.at(-1)?.order ?? 0) + 10;
    setSlides((prev) => [
      ...prev,
      { id: `sl-${Date.now()}`, scope: "WEB", href: "/", alt: "Yeni slayt", order, required: false },
    ]);
    toast.success("Yeni slayt eklendi.");
  };

  return (
    <div className="space-y-4">
      <SettingsCard
        title="Slider"
        description="Anasayfa kaydırıcı slaytları — dosya, bağlantı ve sıra yönetimi."
        action={
          <div className="flex gap-2">
            <Badge tone="primary">Slider {slides.length}</Badge>
            <Badge>Kategori Banner 4</Badge>
          </div>
        }
      >
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-sm">
            <thead className="bg-sunken">
              <tr className="text-left text-[12.5px] text-fg-muted">
                <th className="px-3 py-2.5 font-medium">Görsel</th>
                <th className="px-3 py-2.5 font-medium">Kapsam</th>
                <th className="px-3 py-2.5 font-medium">LİNK (HREF)</th>
                <th className="px-3 py-2.5 font-medium">ALT METİN</th>
                <th className="px-3 py-2.5 font-medium">Sıra</th>
                <th className="px-3 py-2.5 font-medium">Zorunlu</th>
                <th className="px-3 py-2.5 text-right font-medium">İşlem</th>
              </tr>
            </thead>
            <tbody>
              {slides.map((s) => (
                <tr key={s.id} className="border-t border-line align-middle">
                  <td className="px-3 py-3">
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => pickFile(s.id)}
                        className="inline-flex items-center gap-1.5 rounded-md border border-dashed border-line px-2.5 py-1.5 text-[12.5px] text-fg-muted transition-colors hover:border-primary hover:text-primary"
                      >
                        <Upload className="size-3.5" /> Dosya Seç
                      </button>
                      {s.image && (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={s.image} alt="" className="h-8 w-14 rounded border border-line object-cover" />
                      )}
                    </div>
                  </td>
                  <td className="px-3 py-3">
                    <Badge tone={s.scope === "WEB" ? "info" : "warning"}>{s.scope}</Badge>
                  </td>
                  <td className="px-3 py-3">
                    <TextInput value={s.href} onChange={(v) => updateSlide(s.id, { href: v })} mono />
                  </td>
                  <td className="px-3 py-3">
                    <TextInput value={s.alt} onChange={(v) => updateSlide(s.id, { alt: v })} />
                  </td>
                  <td className="px-3 py-3">
                    <span className="inline-block w-14 text-center tabular-nums text-fg-secondary">
                      {s.order}
                    </span>
                  </td>
                  <td className="px-3 py-3">
                    <Badge tone={s.required ? "danger" : "neutral"}>{s.required ? "Zorunlu" : "Opsiyonel"}</Badge>
                  </td>
                  <td className="px-3 py-3 text-right">
                    <button
                      type="button"
                      aria-label="Slaytı sil"
                      onClick={() => setSlides((prev) => prev.filter((x) => x.id !== s.id))}
                      className="rounded-md p-1.5 text-fg-faint transition-colors hover:bg-danger-soft hover:text-danger"
                    >
                      <Trash2 className="size-4" />
                    </button>
                  </td>
                </tr>
              ))}
              {slides.length === 0 && (
                <tr>
                  <td colSpan={7} className="px-3 py-6 text-center text-[13px] text-fg-muted">
                    Slayt yok — “Slayt Ekle” ile başlayın.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={addSlide}
            className="inline-flex h-9 items-center gap-1.5 rounded-md bg-primary px-3 text-[13px] font-medium text-primary-fg transition-colors hover:bg-primary-hover"
          >
            <Plus className="size-3.5" /> Slayt Ekle
          </button>
          <button
            type="button"
            onClick={() => void handleSave()}
            className="inline-flex h-9 items-center gap-1.5 rounded-md border border-line bg-surface px-3 text-[13px] font-medium text-fg-secondary transition-colors hover:bg-fill-1"
          >
            Değiştir
          </button>
        </div>
        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={onFile}
        />
      </SettingsCard>

      <div className="grid gap-4 md:grid-cols-2">
        <SettingsCard title="Giriş Modalı" description="Oyuncu giriş penceresinin davranışı.">
          <Toggle checked={loginModal} onChange={setLoginModal} label="Giriş modalını göster" hint="Sayfa açılışında giriş penceresi çıkar." />
        </SettingsCard>
        <SettingsCard title="Bakım Modu" description="Siteyi geçici olarak kapalıya alın.">
          <Toggle checked={maintenance} onChange={setMaintenance} label="Bakım modu aktif" hint="Oyuncular bakım sayfasını görür; operatörler girişi sürdürür." />
        </SettingsCard>
      </div>

      <SaveBar note="Kaydedilmemiş değişiklikler var." onSave={handleSave} />
    </div>
  );
}

/* ── Oyuncu ana sayfa (/front) içerik yönetimi ──────────────────────── */

function ImageField({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const ref = useRef<HTMLInputElement>(null);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const custom = value.startsWith("data:");
  const options = [
    { value: "", label: "— Görsel seçin —" },
    ...PRESET_IMAGES,
    ...(custom ? [{ value: "__custom", label: "Özel yüklenen görsel" }] : []),
  ];
  const selectValue = custom ? "__custom" : value;

  const onFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setBusy(true);
    setErr(null);
    try {
      onChange(await readImageFile(file));
    } catch (ex) {
      setErr(ex instanceof Error ? ex.message : "Görsel yüklenemedi.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-w-[320px]">
      <div className="flex items-center gap-2">
        <div className="flex h-10 w-16 shrink-0 items-center justify-center overflow-hidden rounded-md border border-line bg-sunken">
          {value ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={value} alt="" className="size-full object-cover" />
          ) : (
            <Upload className="size-4 text-fg-faint" />
          )}
        </div>
        <div className="min-w-0 flex-1">
          <Select
            value={selectValue}
            onChange={(v) => {
              if (v !== "__custom") onChange(v);
            }}
            options={options}
          />
        </div>
        <button
          type="button"
          onClick={() => ref.current?.click()}
          disabled={busy}
          className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-md border border-line bg-surface px-3 text-[12.5px] font-medium text-fg-secondary transition-colors hover:bg-fill-1 disabled:opacity-60"
        >
          {busy ? <Loader2 className="size-3.5 animate-spin" /> : <Upload className="size-3.5" />} Yükle
        </button>
      </div>
      {err && <p className="mt-1 text-[12px] text-danger">{err}</p>}
      <input ref={ref} type="file" accept="image/*" className="hidden" onChange={onFile} />
    </div>
  );
}

/* ── Site logosu yükleme alanı ──────────────────────────────────────── */

function LogoCard({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const toast = useToast();
  const ref = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const onFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setBusy(true);
    setErr(null);
    try {
      let src: string;
      if (file.type.startsWith("video/")) {
        // Video: dönüşüm yok — doğrudan data URL (localStorage kotası için sınırlı).
        if (file.size > 1.5 * 1024 * 1024) {
          throw new Error("Video çok büyük — en fazla 1.5 MB (localStorage kotası).");
        }
        src = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onerror = () => reject(new Error("Video dosyası okunamadı."));
          reader.onload = () => resolve(String(reader.result));
          reader.readAsDataURL(file);
        });
      } else {
        src = await readImageFile(file, 720, "image/webp", 0.92);
      }
      onChange(src);
      toast.success(`“${file.name}” yüklendi — değişikliği kaydetmek için Kaydet'e basın.`);
    } catch (ex) {
      setErr(ex instanceof Error ? ex.message : "Dosya yüklenemedi.");
    } finally {
      setBusy(false);
    }
  };

  const isDefault = value === DEFAULT_LOGO;
  const isVideo = isVideoLogo(value);
  const badge = !value ? "Metin logo" : isVideo ? "Video logo" : "Görsel aktif";

  return (
    <SettingsCard
      title="Site Logosu"
      description="Header, footer ve giriş sayfasındaki marka logosu — kaydettikten sonra /front anında güncellenir."
      action={<Badge tone={value ? "primary" : "neutral"}>{badge}</Badge>}
    >
      <div className="flex flex-wrap items-start gap-4">
        {/* Önizleme — gerçek header zemin renginde */}
        <div className="flex h-24 w-72 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-line bg-[#0d2142] px-4">
          {value && isVideo ? (
            <video
              src={value}
              autoPlay
              loop
              muted
              playsInline
              aria-label="Site logosu önizlemesi"
              className="max-h-full max-w-full w-auto object-contain"
              style={{ mixBlendMode: "screen" }}
            />
          ) : value ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={value} alt="Site logosu önizlemesi" className="max-h-full max-w-full w-auto object-contain" />
          ) : (
            <span className="text-[13px] text-[#9db4d4]">Logo yok — metin logo gösterilir</span>
          )}
        </div>

        <div className="min-w-[260px] flex-1 space-y-2">
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => ref.current?.click()}
              disabled={busy}
              className="inline-flex h-9 items-center gap-1.5 rounded-md bg-primary px-3 text-[13px] font-medium text-primary-fg transition-colors hover:bg-primary-hover disabled:opacity-60"
            >
              {busy ? <Loader2 className="size-3.5 animate-spin" /> : <Upload className="size-3.5" />} Dosya Yükle
            </button>
            <button
              type="button"
              onClick={() => {
                onChange(DEFAULT_LOGO);
                setErr(null);
                toast.success("Varsayılan logo videosu geri yüklendi.");
              }}
              disabled={isDefault}
              className="inline-flex h-9 items-center gap-1.5 rounded-md border border-line bg-surface px-3 text-[13px] font-medium text-fg-secondary transition-colors hover:bg-fill-1 disabled:opacity-50"
            >
              Varsayılana Dön
            </button>
            <button
              type="button"
              onClick={() => {
                onChange("");
                setErr(null);
                toast.success("Logo kaldırıldı — metin logo kullanılacak.");
              }}
              disabled={!value}
              className="inline-flex h-9 items-center gap-1.5 rounded-md border border-line bg-surface px-3 text-[13px] font-medium text-fg-secondary transition-colors hover:bg-danger-soft hover:text-danger disabled:opacity-50"
            >
              <Trash2 className="size-3.5" /> Kaldır
            </button>
          </div>
          <p className="text-[12px] leading-relaxed text-fg-muted">
            Varsayılan: döngüye alınan neon logo <strong>videosu</strong> (mp4). Yükleyebilecekleriniz: görsel
            (PNG/WebP/JPG, en fazla 5 MB — otomatik 720px’e küçültülür) veya video (MP4/WebM, en fazla 1.5 MB).
          </p>
          {isDefault && (
            <p className="text-[12px] text-fg-muted">
              Şu an varsayılan Heraklesbet logo videosu kullanılıyor (header, footer ve giriş sayfasında oynar).
            </p>
          )}
          {err && <p className="text-[12px] text-danger">{err}</p>}
        </div>
      </div>
      <input ref={ref} type="file" accept="image/*,video/*" className="hidden" onChange={onFile} />
    </SettingsCard>
  );
}

function FrontTab() {
  const toast = useToast();
  const [c, setC] = useState<FrontContent | null>(null);

  // İçerik DB'den (settings.site_content) yüklenir; kayıt yoksa varsayılan.
  useEffect(() => {
    void fetchFrontContent().then(setC);
  }, []);

  if (!c) {
    return (
      <SettingsCard title="Oyuncu Ana Sayfa (/front)" description="İçerik yükleniyor…">
        <div className="flex items-center gap-2 rounded-lg bg-sunken px-4 py-6 text-[13px] text-fg-muted">
          <Loader2 className="size-4 animate-spin" /> İçerik yükleniyor…
        </div>
      </SettingsCard>
    );
  }

  const handleSave = async (): Promise<boolean> => {
    const next: FrontContent = { ...c, updatedAt: Date.now() };
    try {
      const res = await fetch("/api/admin/settings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "save", key: "site_content", value: next }),
      });
      const out = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string };
      if (!res.ok || out.error) {
        toast.error(out.error ?? "Kaydedilemedi.");
        return false;
      }
      saveFrontContent(next); // yerel önbellek (çevrimdışı yedek)
      setC(next);
      return true;
    } catch {
      toast.error("Kaydedilemedi — ağ hatası.");
      return false;
    }
  };

  const updateSlide = (id: string, p: Partial<FrontContent["slides"][number]>) =>
    setC({ ...c, slides: c.slides.map((s) => (s.id === id ? { ...s, ...p } : s)) });

  const addSlide = () =>
    setC({
      ...c,
      slides: [
        ...c.slides,
        {
          id: `fs-${Date.now()}`,
          image: "",
          href: "/front/login?mode=register",
          alt: "Yeni banner",
          kicker: "",
          title: "",
          sub: "",
          cta: "",
          enabled: true,
          order: (c.slides.at(-1)?.order ?? 0) + 10,
        },
      ],
    });

  const updateIconCard = (id: string, p: Partial<FrontContent["iconCards"][number]>) =>
    setC({ ...c, iconCards: c.iconCards.map((x) => (x.id === id ? { ...x, ...p } : x)) });

  const updateAction = (id: string, p: Partial<FrontContent["actionCards"][number]>) =>
    setC({ ...c, actionCards: c.actionCards.map((x) => (x.id === id ? { ...x, ...p } : x)) });

  return (
    <div className="space-y-4">
      <LogoCard value={c.logo} onChange={(v) => setC({ ...c, logo: v })} />

      <SettingsCard
        title="Oyuncu Ana Sayfa (/front)"
        description="Duyuru şeridi, slider/banner'lar, ikon kartları, promosyon ve footer — kayıt sonrası /front anında güncellenir."
        action={
          <div className="flex items-center gap-2">
            <Badge tone="primary">{c.slides.filter((s) => s.enabled).length} aktif banner</Badge>
            <a
              href="/front"
              target="_blank"
              rel="noreferrer"
              className="inline-flex h-8 items-center gap-1.5 rounded-md border border-line bg-surface px-3 text-[12.5px] font-medium text-fg-secondary transition-colors hover:bg-fill-1"
            >
              <ExternalLink className="size-3.5" /> Ön yüzü görüntüle
            </a>
          </div>
        }
      >
        {/* Duyuru şeridi */}
        <Field label="Duyuru şeridi (ticker)" hint="En üstte kayan yazı — boş bırakırsanız gizlenir.">
          <TextInput value={c.ticker} onChange={(v) => setC({ ...c, ticker: v })} placeholder="Duyuru metni…" />
        </Field>
      </SettingsCard>

      {/* Slider / Banner'lar */}
      <SettingsCard
        title="Slider / Banner'lar"
        description="Anasayfa kaydırıcısı — hazır galeriden seçin veya kendi görselinizi yükleyin (otomatik küçültülür)."
        action={<Badge tone="primary">Slider {c.slides.length}</Badge>}
      >
        <div className="overflow-x-auto">
          <table className="w-full min-w-[900px] text-sm">
            <thead className="bg-sunken">
              <tr className="text-left text-[12.5px] text-fg-muted">
                <th className="px-3 py-2.5 font-medium">Görsel</th>
                <th className="px-3 py-2.5 font-medium">LİNK (HREF)</th>
                <th className="px-3 py-2.5 font-medium">ALT METİN</th>
                <th className="px-3 py-2.5 font-medium">Aktif</th>
                <th className="px-3 py-2.5 font-medium">Sıra</th>
                <th className="px-3 py-2.5 text-right font-medium">İşlem</th>
              </tr>
            </thead>
            <tbody>
              {c.slides.map((s) => (
                <tr key={s.id} className="border-t border-line align-middle">
                  <td className="px-3 py-3">
                    <ImageField value={s.image} onChange={(v) => updateSlide(s.id, { image: v })} />
                  </td>
                  <td className="px-3 py-3">
                    <TextInput value={s.href} onChange={(v) => updateSlide(s.id, { href: v })} mono />
                  </td>
                  <td className="px-3 py-3">
                    <TextInput value={s.alt} onChange={(v) => updateSlide(s.id, { alt: v })} />
                  </td>
                  <td className="px-3 py-3">
                    <button
                      type="button"
                      role="switch"
                      aria-checked={s.enabled}
                      aria-label="Slaytı aktif/pasif yap"
                      onClick={() => updateSlide(s.id, { enabled: !s.enabled })}
                      className={`relative h-6 w-11 rounded-full transition-colors ${s.enabled ? "bg-primary" : "bg-fill-2"}`}
                    >
                      <span
                        className={`absolute top-0.5 size-5 rounded-full bg-white shadow transition-all ${
                          s.enabled ? "left-[22px]" : "left-0.5"
                        }`}
                      />
                    </button>
                  </td>
                  <td className="px-3 py-3">
                    <span className="inline-block w-14 text-center tabular-nums text-fg-secondary">{s.order}</span>
                  </td>
                  <td className="px-3 py-3 text-right">
                    <button
                      type="button"
                      aria-label="Banner'ı sil"
                      onClick={() => setC({ ...c, slides: c.slides.filter((x) => x.id !== s.id) })}
                      className="rounded-md p-1.5 text-fg-faint transition-colors hover:bg-danger-soft hover:text-danger"
                    >
                      <Trash2 className="size-4" />
                    </button>
                  </td>
                </tr>
              ))}
              {c.slides.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-3 py-6 text-center text-[13px] text-fg-muted">
                    Banner yok — “Slayt Ekle” ile başlayın.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        <button
          type="button"
          onClick={addSlide}
          className="inline-flex h-9 items-center gap-1.5 rounded-md bg-primary px-3 text-[13px] font-medium text-primary-fg transition-colors hover:bg-primary-hover"
        >
          <Plus className="size-3.5" /> Slayt Ekle
        </button>
      </SettingsCard>

      {/* Hızlı ikon kartları */}
      <SettingsCard
        title="Hızlı İkon Kartları"
        description="Slider'ın üstündeki 6 yuvarlak kart — başlık ve simge."
        action={<Badge tone="primary">{c.iconCards.length} kart</Badge>}
      >
        <div className="space-y-2">
          {c.iconCards.map((ic) => (
            <div key={ic.id} className="flex gap-2">
              <TextInput value={ic.label} onChange={(v) => updateIconCard(ic.id, { label: v })} placeholder="Kart başlığı" />
              <div className="w-48 shrink-0">
                <Select
                  value={ic.icon}
                  onChange={(v) => updateIconCard(ic.id, { icon: v as FrontContent["iconCards"][number]["icon"] })}
                  options={ICON_OPTIONS}
                />
              </div>
              <button
                type="button"
                aria-label="İkon kartını sil"
                onClick={() => setC({ ...c, iconCards: c.iconCards.filter((x) => x.id !== ic.id) })}
                className="rounded-md px-2.5 text-fg-faint transition-colors hover:bg-danger-soft hover:text-danger"
              >
                <Trash2 className="size-4" />
              </button>
            </div>
          ))}
          <button
            type="button"
            onClick={() =>
              setC({
                ...c,
                iconCards: [...c.iconCards, { id: `ic-${Date.now()}`, label: "Yeni Kart", icon: "star" }],
              })
            }
            className="inline-flex h-9 items-center gap-1.5 rounded-md border border-line bg-surface px-3 text-[13px] font-medium text-fg-secondary transition-colors hover:bg-fill-1"
          >
            <Plus className="size-3.5" /> Kart Ekle
          </button>
        </div>
      </SettingsCard>

      {/* Aksiyon kartları */}
      <SettingsCard
        title="Aksiyon Kartları"
        description="Ana slider altındaki büyük kartlar (Üyelik Oluştur, V.I.P …)."
        action={<Badge tone="primary">{c.actionCards.length} kart</Badge>}
      >
        <div className="space-y-2">
          {c.actionCards.map((a) => (
            <div key={a.id} className="flex gap-2">
              <div className="min-w-0 flex-1">
                <TextInput value={a.title} onChange={(v) => updateAction(a.id, { title: v })} placeholder="Başlık" />
              </div>
              <div className="min-w-0 flex-1">
                <TextInput value={a.sub} onChange={(v) => updateAction(a.id, { sub: v })} placeholder="Alt metin" />
              </div>
              <div className="w-44 shrink-0">
                <Select
                  value={a.icon}
                  onChange={(v) => updateAction(a.id, { icon: v as FrontContent["actionCards"][number]["icon"] })}
                  options={ICON_OPTIONS}
                />
              </div>
              <button
                type="button"
                aria-label="Aksiyon kartını sil"
                onClick={() => setC({ ...c, actionCards: c.actionCards.filter((x) => x.id !== a.id) })}
                className="rounded-md px-2.5 text-fg-faint transition-colors hover:bg-danger-soft hover:text-danger"
              >
                <Trash2 className="size-4" />
              </button>
            </div>
          ))}
          <button
            type="button"
            onClick={() =>
              setC({
                ...c,
                actionCards: [
                  ...c.actionCards,
                  { id: `ac-${Date.now()}`, title: "Yeni Kart", sub: "Hemen Kazan!", icon: "percent" },
                ],
              })
            }
            className="inline-flex h-9 items-center gap-1.5 rounded-md border border-line bg-surface px-3 text-[13px] font-medium text-fg-secondary transition-colors hover:bg-fill-1"
          >
            <Plus className="size-3.5" /> Kart Ekle
          </button>
        </div>
      </SettingsCard>

      {/* Promosyon bölümü */}
      <SettingsCard title="Promosyon Bölümü" description="Sayfanın alt kısmındaki geniş promosyon bandı.">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Başlık">
            <TextInput value={c.promo.title} onChange={(v) => setC({ ...c, promo: { ...c.promo, title: v } })} />
          </Field>
          <Field label="Buton Metni">
            <TextInput value={c.promo.cta} onChange={(v) => setC({ ...c, promo: { ...c.promo, cta: v } })} />
          </Field>
        </div>
        <Field label="Açıklama">
          <TextInput value={c.promo.sub} onChange={(v) => setC({ ...c, promo: { ...c.promo, sub: v } })} />
        </Field>
        <Field label="Arka Plan Görseli">
          <ImageField value={c.promo.image} onChange={(v) => setC({ ...c, promo: { ...c.promo, image: v } })} />
        </Field>
      </SettingsCard>

      {/* Footer */}
      <SettingsCard title="Footer İçeriği" description="Hakkında metni, lisans bilgisi ve bağlantı sütunları.">
        <Field label="Hakkında Metni">
          <TextArea rows={2} value={c.footerAbout} onChange={(v) => setC({ ...c, footerAbout: v })} />
        </Field>
        <Field label="Lisans & Telif Metni">
          <TextArea rows={3} value={c.footerLicense} onChange={(v) => setC({ ...c, footerLicense: v })} />
        </Field>
        <div className="space-y-4">
          {c.footerCols.map((col) => (
            <div key={col.id} className="rounded-lg border border-line bg-sunken p-3">
              <div className="mb-2 flex items-center gap-2">
                <TextInput
                  value={col.title}
                  onChange={(v) =>
                    setC({ ...c, footerCols: c.footerCols.map((x) => (x.id === col.id ? { ...x, title: v } : x)) })
                  }
                  placeholder="Sütun başlığı"
                />
                <button
                  type="button"
                  aria-label="Footer sütununu sil"
                  onClick={() => setC({ ...c, footerCols: c.footerCols.filter((x) => x.id !== col.id) })}
                  className="rounded-md p-2 text-fg-faint transition-colors hover:bg-danger-soft hover:text-danger"
                >
                  <Trash2 className="size-4" />
                </button>
              </div>
              <TextArea
                rows={3}
                value={col.links.join("\n")}
                onChange={(v) =>
                  setC({
                    ...c,
                    footerCols: c.footerCols.map((x) =>
                      x.id === col.id ? { ...x, links: v.split("\n").map((l) => l.trim()).filter(Boolean) } : x
                    ),
                  })
                }
                placeholder={"Her satıra bir bağlantı"}
              />
            </div>
          ))}
          <button
            type="button"
            onClick={() =>
              setC({
                ...c,
                footerCols: [...c.footerCols, { id: `fc-${Date.now()}`, title: "Yeni Sütun", links: ["Bağlantı 1"] }],
              })
            }
            className="inline-flex h-9 items-center gap-1.5 rounded-md border border-line bg-surface px-3 text-[13px] font-medium text-fg-secondary transition-colors hover:bg-fill-1"
          >
            <Plus className="size-3.5" /> Sütun Ekle
          </button>
        </div>
      </SettingsCard>

      <SaveBar note="Kaydedilmemiş değişiklikler var — Kaydet'e basın, /front güncellensin." onSave={handleSave} />
    </div>
  );
}

/** Hakkımızda alt sayfaları (/front/info/[slug]) içerik yönetimi. */
function InfoPagesTab() {
  const toast = useToast();
  const [c, setC] = useState<FrontContent | null>(null);
  const [openSlug, setOpenSlug] = useState<string | null>(null);

  // İçerik DB'den (settings.site_content) yüklenir.
  useEffect(() => {
    void fetchFrontContent().then(setC);
  }, []);

  if (!c) {
    return (
      <SettingsCard title="Hakkımızda Sayfaları" description="İçerik yükleniyor…">
        <div className="flex items-center gap-2 rounded-lg bg-sunken px-4 py-6 text-[13px] text-fg-muted">
          <Loader2 className="size-4 animate-spin" /> İçerik yükleniyor…
        </div>
      </SettingsCard>
    );
  }

  const pages = c.infoPages ?? [];

  const handleSave = async (): Promise<boolean> => {
    const next: FrontContent = { ...c, infoPages: pages, updatedAt: Date.now() };
    try {
      const res = await fetch("/api/admin/settings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "save", key: "site_content", value: next }),
      });
      const out = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string };
      if (!res.ok || out.error) {
        toast.error(out.error ?? "Kaydedilemedi.");
        return false;
      }
      saveFrontContent(next);
      setC(next);
      return true;
    } catch {
      toast.error("Kaydedilemedi — ağ hatası.");
      return false;
    }
  };

  const updatePage = (slug: string, p: Partial<FrontInfoPage>) =>
    setC({ ...c, infoPages: pages.map((x) => (x.slug === slug ? { ...x, ...p } : x)) });

  return (
    <div className="space-y-4">
      <SettingsCard
        title="Hakkımızda Sayfaları"
        description="/front/info/[slug] Hakkımızda sayfaları — başlık ve gövde metni buradan düzenlenir. Ön yüzde üst menüdeki Hakkımızda bağlantısı bu sayfalara gider."
        action={
          <div className="flex items-center gap-2">
            <Badge tone="primary">{pages.length} sayfa</Badge>
            <a
              href="/front/info/hakkimizda"
              target="_blank"
              rel="noreferrer"
              className="inline-flex h-8 items-center gap-1.5 rounded-md border border-line bg-surface px-3 text-[12.5px] font-medium text-fg-secondary transition-colors hover:bg-fill-1"
            >
              <ExternalLink className="size-3.5" /> Ön yüzü görüntüle
            </a>
          </div>
        }
      >
        <div className="divide-y divide-line rounded-lg border border-line">
          {pages.map((p) => {
            const open = openSlug === p.slug;
            return (
              <div key={p.slug}>
                <div className="flex items-center gap-3 px-3 py-2.5">
                  <button
                    type="button"
                    onClick={() => setOpenSlug(open ? null : p.slug)}
                    className="flex min-w-0 flex-1 items-center gap-2 text-left"
                    aria-expanded={open}
                  >
                    <ChevronRight
                      className={`size-4 shrink-0 text-fg-muted transition-transform ${open ? "rotate-90" : ""}`}
                    />
                    <span className="truncate text-[13.5px] font-medium text-fg">{p.title}</span>
                    <span className="shrink-0 truncate text-[12px] text-fg-muted">
                      /front/info/{p.slug}
                    </span>
                  </button>
                  <Badge tone={p.body.trim() ? "success" : "warning"}>
                    {p.body.trim() ? "Dolu" : "Boş"}
                  </Badge>
                </div>

                {open && (
                  <div className="space-y-3 border-t border-line bg-sunken/40 px-4 py-4">
                    <Field label="Sayfa başlığı">
                      <TextInput value={p.title} onChange={(v) => updatePage(p.slug, { title: v })} />
                    </Field>
                    <Field
                      label="İçerik"
                      hint="Paragrafları boş satırla ayırın. Ön yüzde başlıklı madde olarak sunulur."
                    >
                      <TextArea
                        value={p.body}
                        onChange={(v) => updatePage(p.slug, { body: v })}
                        rows={14}
                        placeholder="Sayfa metni…"
                      />
                    </Field>
                    <a
                      href={`/front/info/${p.slug}`}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex h-8 items-center gap-1.5 rounded-md border border-line bg-surface px-3 text-[12.5px] font-medium text-fg-secondary transition-colors hover:bg-fill-1"
                    >
                      <ExternalLink className="size-3.5" /> Sayfayı görüntüle
                    </a>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </SettingsCard>

      <SaveBar
        note="Kaydedilmemiş değişiklikler var — Kaydet'e basın, /front/info sayfaları güncellensin."
        onSave={handleSave}
      />
    </div>
  );
}

export function SiteContentView() {
  const [tab, setTab] = useState("front");

  return (
    <div className="space-y-4">
      <PageHeader
        icon={Globe}
        title="Site İçeriği"
        countLabel="içerik"
        description="Ana sayfa, pop-up, menü ve footer içerik yönetimi."
        action={<Badge tone="primary">Yayında</Badge>}
      />

      <div className="overflow-x-auto">
        <div className="min-w-[720px]">
          <Segment value={tab} onChange={setTab} options={TABS} />
        </div>
      </div>

      {tab === "front" ? (
        <FrontTab />
      ) : tab === "info" ? (
        <InfoPagesTab />
      ) : tab === "home" ? (
        <HomeTab />
      ) : (
        <SettingsCard
          title={TABS.find((t) => t.value === tab)?.label ?? ""}
          description="Bu bölüm için içerik yönetimi — kayıt işlemleri yakında aktif olacak."
        >
          <p className="rounded-lg bg-sunken px-4 py-6 text-center text-[13px] text-fg-muted">
            Bu sekme için içerik girişi hazırlanıyor.
          </p>
        </SettingsCard>
      )}
    </div>
  );
}
