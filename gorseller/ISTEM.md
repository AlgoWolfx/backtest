# GXREPLAY görselleri: Codex için istem

Bu dosya, görselleri üretecek ajana (Codex) verilen görevdir. Görselleri bu PR'ın dalına (`docs/gorsel-istemi`) koy ve PR'ı açık bırak. Siteye yerleştirme ayrı bir işte yapılacak.

## Görev

GXREPLAY'in logosunu, uygulama simgelerini ve paylaşım görsellerini üret. Çıktılar aşağıdaki listedeki ad, ölçü ve biçimle `gorseller/cikti/` klasöründe olmalı.

- Yalnızca `gorseller/` klasöründe çalış. Uygulama kodunu, `site/`, `src/`, `public/` ve `server/` klasörlerini değiştirme, projeye bağımlılık ekleme.
- Soru sormadan ilerle. Belirsiz kalan yerde en sade seçeneği seç ve `gorseller/cikti/NOTLAR.md` dosyasına bir cümleyle yaz.

## Ürün

GXREPLAY, geçmiş fiyatları mum mum açarak backtest yapılan ücretsiz bir web uygulamasıdır. Kullanıcı bir gün ve saat seçer, gelecek mumları görmeden karar verir, emir girer ve sonucunu inceler. Kitlesi forex, metal ve endeks işlemleri yapan Türkçe konuşan trader'lar, özellikle ICT/SMC yöntemini kullananlar. Uygulama bilgisayar ekranında kullanılır, koyu temalıdır ve TradingView'e alışkın birine tanıdık gelir.

Marka tek cümleyle: **Sonraki mumu görmeden karar ver.**

## Görsel dil

| Ad | Renk | Kullanım |
| --- | --- | --- |
| Zemin | `#0c0d0f` | Ana arka plan |
| Yüzey | `#141517` | Kart, çerçeve içi |
| Çizgi | `#2a2c30` | İnce ayraç, çerçeve |
| Yazı | `#ededeb` | Başlık, logo |
| İkincil yazı | `#a1a4a9` | Açıklama |
| Yükseliş | `#089981` | Yalnızca yükselen mum, kâr |
| Düşüş | `#f23645` | Yalnızca düşen mum, zarar, stop |

- Yazı tipi: Archivo. Dosyaları `site/fonts/` içinde (OFL lisanslı). Türkçe harfler için `latin-ext` dosyasını da yükle. Başlık ağırlığı 640, harf aralığı -0.036em.
- Köşe yarıçapı: büyük yüzey 14 px, küçük öğe 8 px. Logo karesinde kenarın dörtte biri.
- Marka siyah, beyaz ve gridir. Yeşil ve kırmızı fiyat yönü dışında kullanılmaz.
- His: sakin, net, işine odaklı bir araç. Bolca boşluk, tek odak noktası.

Kullanma: mor ya da mavi parlama, neon, renk geçişli yazı, cam efekti, 3B para, roket, boğa ve ayı figürü, insan yüzü, para destesi, hazır stok fotoğraf görünümü.

## Kaynaklar

`gorseller/kaynak/` klasöründe:

- `oturum.webp`, `ilerlet.webp`, `sablon.webp`, `emir.webp`, `sonuc.webp`: panelin gerçek ekran görüntüleri (1600 px genişlikte, örnek hesapla çekildi).
- `bugunku-simge.svg`: şu an sitede kullanılan simge.
- `gecici-og.png`: şimdilik kullanılan paylaşım görseli. Bunun yerine daha iyisi gelecek.

## Kesin kurallar

1. **Panel ekranını çizme ve yapay olarak üretme.** Ürün görünecekse yalnızca `kaynak/` içindeki gerçek görüntüleri kullan. Kırpabilir, küçültebilir, çerçeveleyebilirsin; içindeki yazı ve sayıları değiştiremezsin.
2. **Yazıları görsel üretme modeline yazdırma.** Bütün metni HTML ya da SVG ile, Archivo kullanarak yerleştir ve tarayıcıyla PNG'ye çevir. Türkçe harfler (ç, ğ, ı, İ, ö, ş, ü) eksiksiz olmalı. Görsel modelini en fazla soyut, yazısız bir arka plan için kullan; gerek yoksa hiç kullanma.
3. **Logo elle yazılmış, temiz bir SVG olmalı.** Bitmap'ten çevrilmiş vektör, gömülü PNG, filtre ve gölge olmasın.
4. TradingView, Dukascopy, broker ya da fon şirketi logosu kullanma ve onlarla ortaklık ima etme.
5. Kazanç vaadi, kullanıcı sayısı, puan, yorum ya da "en iyi" gibi doğrulanmamış iddialar yazma.
6. Kişisel bilgi, e-posta adresi, sosyal medya hesabı ya da site adresi yazma. Kalıcı alan adı henüz belli değil.
7. Metinlerde uzun tire (—) kullanma. Yalnızca aşağıda verilen metinleri kullan.

## Üretilecekler

### 1. Logo önerileri

Üç ayrı yön çiz ve `gorseller/cikti/logo-oneriler.png` dosyasında yan yana göster. Görsel 2400 × 1350 px olsun. Her yönü 256, 64, 32 ve 16 px boyutunda, koyu ve açık zeminde ve yanında GXREPLAY yazısıyla göster.

- **A, bugünkünün inceltilmişi:** dört dikey çubuklu kare simge. Çubukları piksele oturt, 16 px'te birbirine karışmasın.
- **B, gizli mum:** açılmış mumlar ve henüz açılmamış olan bir sonraki mum. Ürünün fikrini anlatmalı.
- **C, harften gelen işaret:** G ve X harflerinden ya da oynat simgesinden türeyen, mum grafiğine bağlanan tek parça bir işaret.

Üç yönün SVG'sini `logo-a.svg`, `logo-b.svg`, `logo-c.svg` olarak kaydet. 16 px'te en okunaklı ve en ayırt edici olanı seç, nedenini NOTLAR.md'ye yaz. Aşağıdaki bütün dosyaları seçtiğin yönle üret.

### 2. Logo dosyaları

| Dosya | Ölçü | Açıklama |
| --- | --- | --- |
| `logo-simge.svg` | `viewBox 0 0 32 32` | Kare simge, koyu zeminde kullanılır |
| `logo-simge-acik.svg` | `viewBox 0 0 32 32` | Açık zemin için tersi |
| `logo-tek-renk.svg` | `viewBox 0 0 32 32` | Kare zemin olmadan, `currentColor` ile |
| `logo-yatay.svg` | yükseklik 32 | Simge ve GXREPLAY yazısı, yazı eğriye çevrilmiş |
| `logo-yatay-acik.svg` | yükseklik 32 | Açık zemin için tersi |

### 3. Tarayıcı ve uygulama simgeleri

| Dosya | Ölçü | Açıklama |
| --- | --- | --- |
| `favicon.svg` | `viewBox 0 0 32 32` | En fazla 2 KB |
| `favicon.ico` | 16, 32, 48 px | Üçü tek dosyada |
| `apple-touch-icon.png` | 180 × 180 | Saydamlık yok, köşeler düz (iOS kendisi yuvarlar) |
| `icon-192.png` | 192 × 192 | |
| `icon-512.png` | 512 × 512 | |
| `icon-maskable-512.png` | 512 × 512 | Zemin kenara kadar dolu, işaret ortadaki %80'lik dairenin içinde |

### 4. Paylaşım kartları

Hepsi 1200 × 630 px, PNG ve en fazla 300 KB. Önemli her şey kenarlardan en az 60 px içeride olsun. WhatsApp'ta 300 px genişliğe küçüldüğünde başlık hâlâ okunmalı.

| Dosya | Başlık | Alt metin | Görüntü |
| --- | --- | --- | --- |
| `og-ana.png` | Sonraki mumu görmeden karar ver. | Mum mum backtest. Tarayıcında, ücretsiz. | `emir.webp` |
| `og-rehber.png` | İlk backtestin için beş adım. | GXREPLAY nasıl kullanılır | `oturum.webp` |

Başlığın son satırında tek sözcük kalmasın. Panel görüntüsünü, küçültüldüğünde de ne olduğu anlaşılacak kadar yakın kırp.

### 5. Topluluk paylaşımları

Discord, Telegram ve Instagram'da duyuru için. PNG, en fazla 1 MB.

| Dosya | Ölçü | Metin | Görüntü |
| --- | --- | --- | --- |
| `duyuru-dikey.png` | 1080 × 1350 | Sonraki mumu görmeden karar ver. / Ücretsiz backtest. | `emir.webp` |
| `duyuru-hikaye.png` | 1080 × 1920 | Geçmişe dön, mumları tek tek aç. / Ücretsiz backtest. | `ilerlet.webp` |
| `ozellik-sablon.png` | 1080 × 1350 | FVG, Order Block, Breaker. Şablonların hazır. | `sablon.webp` |
| `ozellik-sonuc.png` | 1080 × 1350 | Her işlemin kaydı ve sonucu. | `sonuc.webp` |
| `profil.png` | 1080 × 1080 | Yok, yalnızca simge | Daire içinde kırpılınca işaret kesilmesin |

Hikâyede üstten ve alttan 250 px boş kalsın. `/` işareti metinde yeni satır demektir, görsele yazılmaz. `ozellik-sonuc.png` içinde "Örnek hesap" yazısı da bulunsun, çünkü görüntüdeki sonuçlar örnektir.

### 6. Kayıp sayfa görseli

`404.svg`, `viewBox 0 0 480 240`, en fazla 6 KB, zemini saydam. Mumlar soldan gelir ve bir yerde kesilir; devamı ince kesik çizgiyle boş kalır. Yazı yok. Sayfada "Bu adreste sayfa yok." başlığının üstünde duracak.

## Teslim

```
gorseller/cikti/
  NOTLAR.md            seçilen logo yönü, nedeni, verdiğin kararlar
  onizleme.png         bütün çıktıların tek sayfada görünümü
  (yukarıdaki dosyalar)
gorseller/kaynak-kod/  PNG'leri üreten HTML, SVG ve betikler
```

Bitirmeden önce kontrol et:

- [ ] Her dosyanın adı, ölçüsü ve boyutu tabloyla aynı.
- [ ] Her PNG'yi açıp gözünle baktın: taşan yazı, kesilen harf, bozuk Türkçe karakter yok.
- [ ] Simge 16 px'te hem koyu hem açık sekmede okunuyor.
- [ ] Yazıların kontrastı en az 4.5:1.
- [ ] Panel görüntülerindeki sayılar ve yazılar kaynakla aynı.
- [ ] `gorseller/` dışında değişiklik yok.

Sonra bu dala commit at, PR'a `onizleme.png` görselini ve seçtiğin logo yönünü yazan kısa bir yorum bırak. PR'ı birleştirme.

## Sonrasında nereye konacak

Bu bölüm bilgi içindir, Codex'in işi değildir.

| Çıktı | Yeri |
| --- | --- |
| `favicon.svg`, `favicon.ico`, `apple-touch-icon.png`, `icon-*.png` | `public/` |
| `og-ana.png` | `public/og.png` |
| `og-rehber.png` | `/rehber` sayfasının paylaşım kartı |
| `logo-simge.svg` | Site üst ve alt kısmı, panel, giriş ekranı |
| `404.svg` | `site/404.html` |
| Topluluk paylaşımları | Siteye konmaz, elle paylaşılır |
