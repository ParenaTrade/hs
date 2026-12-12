// Heraklesbet — Hakkımızda alt sayfaları (Madde: Hakkımızda menüsü).
// 13 alt başlık; içerik admin panelindeki "Site İçeriği > Hakkımızda Sayfaları"
// sekmesinden düzenlenebilir (FrontContent.infoPages).
// Buradaki metinler varsayılan (ilk açılış) içeriklerdir.

export interface FrontInfoPage {
  slug: string;
  title: string;
  /** Sayfa gövdesi — paragraflar çift satır boşluğu ile ayrılır. */
  body: string;
}

/** Menüdeki sıra — admin panelinde de bu sırayla listelenir. */
export const INFO_PAGE_SLUGS: { slug: string; title: string }[] = [
  { slug: "lisans-ve-yasal-bilgiler", title: "Lisans ve Yasal Bilgiler" },
  { slug: "iletisim", title: "İletişim" },
  { slug: "sikayet-ve-itiraz", title: "Şikayet ve İtiraz" },
  { slug: "adil-oyun-rng-rtp", title: "Adil Oyun RNG ve RTP" },
  { slug: "hakkimizda", title: "Hakkımızda" },
  { slug: "neden-heraklesbet", title: "Neden Heraklesbet?" },
  { slug: "para-cekme-kurallari", title: "Para Çekme Kuralları" },
  { slug: "genel-bonus-kurallari", title: "Genel Bonus Kuralları" },
  { slug: "kullanim-sartlari", title: "Kullanım Şartları" },
  { slug: "sorumlu-bahis", title: "Sorumlu Bahis" },
  { slug: "bayilik-sistemi", title: "Bayilik Sistemi" },
  { slug: "vip-uyelik-sistemi", title: "VIP Üyelik Sistemi" },
  { slug: "ofislerimiz", title: "Ofislerimiz" },
];

const BODIES: Record<string, string> = {
  "lisans-ve-yasal-bilgiler": `Heraklesbet, Curaçao eGaming tarafından verilen 8048/JAZ2026-001 numaralı lisans kapsamında faaliyet gösteren bir eğlence platformudur. Lisansımız, oyunların adilliğini, oyuncu fonlarının ayrı hesaplarda tutulmasını ve sorumlu oyun uygulamalarının kesintisiz yürütülmesini zorunlu kılar.

Platformumuz, Curacao eGaming denetimine tabi bağımsız test laboratuvarları tarafından düzenli olarak denetlenir. Tüm kişisel veriler 256-bit SSL şifreleme ile korunur ve üçüncü taraflarla paylaşılmaz.

18 yaşından küçük kişilerin platformu kullanması kesinlikle yasaktır. Kayıt sırasında yaş doğrulaması zorunludur.`,

  "iletisim": `Heraklesbet müşteri temsilcilerimize 7/24 ulaşabilirsiniz.

Canlı Destek: Ana sayfanın sağ alt köşesindeki "Canlı Destek" butonu ile anında bağlanın.

E-posta: destek@heraklesbet.com

Telegram: t.me/heraklesbetadres

Ortaklık ve sponsorluk talepleri için: ortaklik@heraklesbet.com

Ortalama yanıt süremiz canlı destekte 30 saniye, e-postada 2 saattir.`,

  "sikayet-ve-itiraz": `Heraklesbet'te yaşadığınız sorunları çözmek için üç aşama izliyoruz.

1. Canlı Destek: Sorununuzu ilk olarak canlı destek ekibine iletin. Çoğu talep bu aşamada çözülür.

2. Şikayet Kaydı: Destek ekibi sorunu çözemezse talebiniz kayıt numarası ile şikayet birimine aktarılır. Şikayet birimi 24 saat içinde yazılı yanıt verir.

3. Bağımsız Hakem: Sonuçtan memnun kalmazsanız, Curaçao eGaming lisans koşulları kapsamında bağımsız hakemliğe başvurabilirsiniz.

Şikayetleriniz şikayet@heraklesbet.com adresine kayıt numarası ile iletilmelidir.`,

  "adil-oyun-rng-rtp": `Heraklesbet'te sunulan tüm oyunlar bağımsız sertifikalı rastgele sayı üreticileri (RNG) kullanır.

RNG (Random Number Number Generator): Her tur sonucu, oyun yazılımı tarafından saniyenin binde biri altında üretilen bağımsız bir algoritma ile belirlenir. Ne biz ne de oyun sağlayıcısı sonucu önceden bilemez veya değiştiremeyiz.

RTP (Return to Player): Her oyunun teorik geri dönüş yüzdesi oyun bilgi ekranında yayınlanır. Ortalama RTP değerimiz %96,2 seviyesindedir.

Sertifikalar: Tüm sağlayıcılarımız ISO/IEC 17025 akreditasyonlu laboratuvarlarca düzenli olarak test edilir.`,

  hakkimizda: `Heraklesbet, 2020 yılından bu yana oyuncu odaklı bir eğlence platformu olarak hizmet vermektedir.

60'tan fazla oyun sağlayıcısı, 5.000'in üzerinde slot ve canlı casino oyunu, geniş spor bahisleri marketi ve 7/24 Türkçe canlı destek ile Türkiye ve Avrupa'daki üyelerimize hizmet veriyoruz.

Amacımız; hızlı ödeme, şeffaf kurallar ve adil oyun anlayışıyla, oyuncuların kendini güvende hissettiği bir platform oluşturmaktır.

Ekibimiz; bahis, finans, yazılım ve müşteri deneyimi alanlarında uzman 80'den fazla çalışandan oluşur.`,

  "neden-heraklesbet": `Neden Heraklesbet?

• Anında Ödeme: Yatırım ortalama 5 dakika, çekim ortalama 15 dakika içinde tamamlanır.

• Lisanslı ve Denetimli: Curaçao eGaming lisansı ile faaliyet gösterir, düzenli denetimden geçer.

• Yüksek Oranlar: Sektörün üzerinde oranlar ve özel oran kampanyaları.

• Geniş Oyun Yelpazesi: 60+ sağlayıcı, 5.000+ oyun, canlı casino ve sanal bahis.

• 7/24 Türkçe Destek: Her an yanında olan, Türkçe konuşan canlı destek ekibi.

• Adil Bonus Kuralları: Çevrim şartları şeffaf ve önceden bellidir; sürpriz kısıtlama yoktur.`,

  "para-cekme-kurallari": `Para Çekme Kuralları

• Minimum çekim tutarı: 100 ₺
• Maksimum günlük çekim: 50.000 ₺
• Çekimler yalnızca KYC kimlik doğrulaması tamamlanmış hesaplara yapılır.
• Çekim, yatırım yapılan yöntemle (mevcutsa) aynı yöne yapılır.
• Aktif bonus bulunan hesaplarda bonus çevrimi tamamlanmadan çekim yapılamaz.
• Çekim talepleri finans ekibi tarafından incelenir; ortalama işlem süresi 15 dakikadır.
• IBAN bilgisi, hesap sahibinin kimlik bilgileriyle eşleşmelidir.

İlk çekimden önce kimlik ön/arka fotoğraf ve gerekirse adres belgesi istenir.`,

  "genel-bonus-kurallari": `Genel Bonus Kuralları

• Her üye aynı anda yalnızca bir hoş geldin bonusundan faydalanabilir.
• Bonus çevrim şartları bonus tanımlanırken açıkça belirtilir.
• Çevrim tamamlanana kadar maksimum bahis tutarı bonus miktarının %30'u ile sınırlıdır.
• Bonus süresi 30 gündür; süre dolarsa bonus ve bonus kazançları iptal edilir.
• Bonus suistimali tespit edilen hesaplar askıya alınır.
• Promosyon kodları tek kullanımlıktır ve başka kampanyalarla birleştirilemez.
• Heraklesbet, kampanya koşullarını önceden haber vermeksizin güncelleme hakkını saklı tutar.`,

  "kullanim-sartlari": `Kullanım Şartları

Bu siteyi kullanarak aşağıdaki koşulları kabul etmiş sayılırsınız.

• 18 yaşından büyük olmak zorundasınız.
• Yalnızca bir üyelik açabilirsiniz; aynı IP, cihaz veya ödeme yönteminden açılan ikinci hesaplar kapatılır.
• Kayıt bilgilerinizin doğru ve güncel olması sizin sorumluluğunuzdadır.
• Hesabınız üçüncü kişilere devredilemez.
• Hile, arbitraj veya sistem suistimali tespit edilen hesaplar kapatılır ve bakiyeleri iade edilir.
• Heraklesbet, gerekli gördüğü durumlarda kimlik doğrulaması talep etme hakkına sahiptir.`,

  "sorumlu-bahis": `Sorumlu Bahis

Bahis, bir eğlence şeklidir — bir gelir kaynağı değildir. Heraklesbet, sorumlu oyun oynamayı teşvik eder ve bunu için araçlar sunar.

Kişisel limitler: Günlük, haftalık ve aylık yatırım limiti belirleyebilirsiniz. Limiti canlı destekten anında düşürebilir, artırmak için ise 24 saat bekleme süresi uygulanır.

Mola verme: Hesabınızı 24 saat, 7 gün veya 30 gün süreyle geçici olarak kapatabilirsiniz.

Kalıcı kapanış: Hesabınızı kalıcı olarak kapatmak için destek ekibine başvurun.

Eğer bahis hayatınızı kontrol etmekte zorlanıyorsanız, profesyonel yardım almanızı öneririz. Türkiye'de Yeşilay Danışmanlık Merkezi (YEDAM) 115 numaralı hattan ücretsiz destek sağlar.`,

  "bayilik-sistemi": `Bayilik Sistemi

Heraklesbet bayisi olun, alt oyuncu hacminizden düzenli kazanç elde edin.

• Net kayıp üzerinden %35'e varan paylaşımlı komisyon
• Haftalık ödemeler, minimum 500 ₺
• Sınırsız alt üye ekleme
• Anlık raporlama paneli ve canlı istatistikler
• Bayilere özel 7/24 destek temsilcisi
• Özel promosyon ve matik kodu oluşturma yetkisi

Başvuru için Bayilik Sistemi sayfasındaki formu doldurun; ekibimiz 24 saat içinde sizinle iletişime geçer.`,

  "vip-uyelik-sistemi": `VIP Üyelik Sistemi

Heraklesbet VIP programı, sadık oyuncularımızı özel ayrıcalıklarla ödüllendirir.

Bronz → Gümüş → Altın → Platin → Elmas

• Seviye arttıkça yatırım ve çekim limitleriniz yükselir
• VIP üyeler için özel bonus ve iade oranları
• Kişisel VIP temsilcisi
• Doğum günü ve özel gün bonusları
• Hızlı çekim (öncelikli işlem sırası)
• Özel turnuva ve etkinlik davetleri

Seviyeniz, 30 günlük oyun hacminize göre otomatik olarak güncellenir. Güncel seviyenizi üye panelinizden görebilirsiniz.`,

  ofislerimiz: `Ofislerimiz

Merkez Ofis
Heraklesbet N.V.
Emancipatie Boulevard Dominico F. "Don" Martina 29
Curaçao

Avrupa Operasyon Ofisi
Heraklesbet Europe Ltd.
Level 3, Quantum House, Abate Rigord Street
Ta' Xbiex XBX 1120, Malta

Pazarlama ve Ortaklık Ofisi
Heraklesbet Marketing
Levent Mahallesi, Büyükdere Caddesi No: 201
Şişli / İstanbul, Türkiye

Ticari kayıt numaramız 148428'dir. Tüm yasal yazışmalar merkez ofis adresine yapılmalıdır.`,
};

/** Varsayılan Hakkımızda sayfa listesi. */
export function defaultInfoPages(): FrontInfoPage[] {
  return INFO_PAGE_SLUGS.map((p) => ({ slug: p.slug, title: p.title, body: BODIES[p.slug] ?? "" }));
}

/** Slug → sayfa bulucu. */
export function findInfoPage(pages: FrontInfoPage[], slug: string): FrontInfoPage | undefined {
  return pages.find((p) => p.slug === slug);
}
