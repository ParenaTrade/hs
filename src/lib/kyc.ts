/**
 * KYC belge görselleri için ortak yardımcılar.
 *
 * Yeni yüklemeler Supabase Storage `kyc_images` kovasında saklanır
 * (bkz. supabase/migrations/0010_kyc_storage.sql). Eski kayıtların
 * file_path alanı `data:` URL'i (base64) olabilir — bu format okuma
 * tarafında desteklenir, yazmada kullanılmaz.
 */

/** Storage kovası kimliği. */
export const KYC_BUCKET = "kyc_images";

/** file_path alanı eski formatta (görsel veri içinde) mı? */
export function isDataUrl(filePath: string): boolean {
  return filePath.startsWith("data:");
}

/** Tablo/mobil görünüm için kısa dosya adı. */
export function kycFileName(filePath: string): string {
  if (isDataUrl(filePath)) return "kyc-belge.jpg";
  return filePath.split("/").pop() ?? filePath;
}

/** İnsan okunur etiket (detay satırları için). */
export function kycFileLabel(filePath: string): string {
  return isDataUrl(filePath) ? "Eski format (görsel veri içinde)" : filePath;
}

/**
 * Görüntüleme URL'i.
 * - Eski kayıtlar (data:) doğrudan <img src> olabilir.
 * - Storage kayıtları oturum korumalı uç noktaya yönlendirilir;
 *   hangi uç noktanın kullanılacağını çağıran belirler.
 */
export function kycImageUrl(filePath: string, endpoint = "/api/admin/kyc/image"): string {
  if (isDataUrl(filePath)) return filePath;
  return `${endpoint}?path=${encodeURIComponent(filePath)}`;
}

/** Storage yolu geçerli mi? (path traversal ve data URL engeli) */
export function isValidKycPath(path: string, memberFolder?: string): boolean {
  if (!path || isDataUrl(path)) return false;
  if (path.includes("..") || path.includes("\\")) return false;
  if (!path.startsWith("kyc/")) return false;
  if (memberFolder && !path.startsWith(memberFolder)) return false;
  return true;
}
