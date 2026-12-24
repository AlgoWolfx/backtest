# Özellik sayfası uygulama planı

**Amaç:** Ana sayfada sekiz film: yedisi tek özellik, sonuncusu hepsi bir arada.
**Tasarım:** [2026-12-24-ozellik-sayfasi-design.md](../specs/2026-12-24-ozellik-sayfasi-design.md)
**Yöntem:** Filmler panelin kendisinden kare kare çekilir (sunucu 3742, ayrı test verisi), sayfa düz HTML / CSS / TS kalır, yeni bağımlılık yok.

## Kurallar

- Tek özellikli filmde başka katman açık olmaz: seanslar, True Day Open ve emir paneli kapalı başlar.
- Filmler yalnızca ekrandayken yüklenir; `hareketi azalt` açıksa kendiliğinden oynamaz.
- Sayfada mavi yok, uzun çizgi (em dash) yok, uydurma sayı yok. Kayıt düğmesinin adı her yerde "Ücretsiz kayıt ol".

## Dikkat edilecekler

- Telefonda geniş filmin yazısı okunmaz: 390 pikselde film kenardan kenara, metin üstte; yatay taşma 0.
- Eski `#panel` ve `#ozellikler` bağlantıları çalışmaya devam eder.
- Durdurulan film, ekrandan çıkıp geri gelince kendiliğinden başlamaz.
- Bozuk ya da eksik film dosyası: sekiz mp4 ve sekiz webp 200 döner, boyutları HTML'deki orana uyar.
- Toplam indirme sayfa açılışında artmaz: ilk ekranda hiç mp4 istenmez.

## Görevler

- [ ] **1. Filmler.** `site/film/{replay,killzone,tpl,order,four,perf,fon}` + son film `panel`. Kontrol: her filmden kareler açılıp fazladan katman olmadığı gözle doğrulanır.
- [ ] **2. Açılış denemesi.** `site/demo.ts` içinden NY AM gölgesi kalkar. Kontrol: Al +2.0R, Sat −1.0R.
- [ ] **3. Sayfa.** `site/index.html`, `site/site.css`: `.bento` ve `.fund` yerine sırayla sekiz `.feature` bölümü; son bölüm `#panel`, altında kayıt düğmesi. `site/live.ts` içinden kullanılmayan `tf` grafiği ve bakiye eğrisi çıkar, hesap sayfalarının `replay` grafiği kalır.
- [ ] **4. Deneme.** `tsc`, `vitest`, `vite build`; 390 / 900 / 1440 / 1920 ekran görüntüleri; film oynama, durdurma ve hareket azaltma; hesap açma akışı.
