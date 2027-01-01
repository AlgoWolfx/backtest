<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="gorseller/cikti/logo-yatay.svg" />
    <img src="gorseller/cikti/logo-yatay-acik.svg" alt="GXREPLAY" height="48" />
  </picture>
</p>

<h1 align="center">Sonraki mumu görmeden karar ver.</h1>

<p align="center">
  Forex, metal ve endeksler için ücretsiz backtest aracı.<br />
  Geçmişten bir gün seç, mumları tek tek aç, işlemini gerçekten yaşıyormuş gibi yönet.
</p>

<p align="center">
  <a href="#özellikler">Özellikler</a> ·
  <a href="#sonuç-nasıl-hesaplanıyor">Hesaplama</a> ·
  <a href="#kendi-bilgisayarında-çalıştır">Kurulum</a> ·
  <a href="docs/ayrintilar.md">Teknik ayrıntılar</a>
</p>

![Mumlar tek tek açılıyor, bir alış emri veriliyor ve işlem hedefte kapanıyor](docs/tanitim.webp)

<p align="center"><sub>US100, 14 Mart 2025, New York açılışı. Gerçek fiyat verisi, örnek hesap.</sub></p>

## Neden GXREPLAY?

Bitmiş bir grafiğe bakınca her işlem kolay görünür. GXREPLAY geleceği gizler: mum kapanmadan ne olacağını bilemezsin, canlıda olduğu gibi karar vermek zorunda kalırsın.

- **Ücretsiz.** Ücretli plan, deneme süresi ya da kart bilgisi yok.
- **Karar senin.** Sinyal ya da yapay zekâ önerisi vermez.
- **Gerçek spread.** 2020'den bugüne 1 dakikalık veri, bid ve ask ayrı ayrı.
- **Tanıdık.** Çizim araçları, zaman dilimleri ve kısayollar TradingView'e alışkın biri için hazırlandı.

## Özellikler

### Mum mum ilerle

Günü ve New York saatini seç, oradan başla. Tek tek ilerle, oynat ya da istediğin saate, seansa ve mum kapanışına atla. Üst zaman dilimlerindeki yarım mumlar da yalnızca o ana kadarki fiyatı gösterir.

![Oturum kurma ekranı: parite, gün, saat, hesap ve risk seçimi](gorseller/kaynak/oturum.webp)

### ICT ve SMC araçları

Bir kutu çiz, listeden Order Block, Breaker, FVG ya da kendi şablonunu seç. Asia, London ve New York killzone kutuları seansla birlikte büyür; high ve low çizgileri fiyat değince biter.

![Seçili kutunun şablon menüsü: BISI, SIBI, IFVG, Order Block, Breaker Block](gorseller/kaynak/sablon.webp)

### Riskini yaz, lotu o hesaplasın

Market, limit ve stop emri ver. Stopu ve hedefi gir ya da grafikte tıkla, lot seçtiğin risk yüzdesine göre hesaplansın.

![Emir paneli ve grafikte stopu ile hedefi görünen açık işlem](gorseller/kaynak/emir.webp)

### Her işlemin kaydı

Giriş ve çıkışın görüntüsü günlüğe kendiliğinden eklenir. Kazanma oranı, toplam R, düşüş, seans ve güne göre sonuçlar tek sayfada. Her işlemden sonra "gerçek hesapta da tutar mıydın?" sorusu, hataların ve notların kaydedilir. Bütün işlemlerini Excel dosyası olarak indirebilirsin.

![Performans sayfası: net kâr, kazanma oranı, toplam R ve düşüş](gorseller/kaynak/sonuc.webp)

### Ve dahası

- **Dört grafik, tek saat.** Farklı pariteleri ve zaman dilimlerini yan yana aç, hepsi birlikte ilerlesin.
- **Fon hesabı denemesi.** Kâr hedefini, günlük ve en yüksek kaybı gir. Aşarsan pozisyonlar kapanır, hesap patlar.
- **Klavyeyle kullanım.** `→` ilerletir, `Boşluk` oynatır, `Alt + R` kutu çizer, `N` sonraki seansa gider.

## Pariteler

| Forex | Metal | Endeks |
| --- | --- | --- |
| EURUSD, GBPUSD, USDJPY | XAUUSD, XAGUSD | US100, US500, DXY |

Zaman dilimleri 1 dakikadan 1 aya kadar. Fiyatların kaynağı Dukascopy'dir; GXREPLAY'in Dukascopy ile bir bağı yoktur.

## Sonuç nasıl hesaplanıyor?

Backtest, kendine karşı dürüst olduğu kadar işe yarar. Bu yüzden belirsiz durumlar lehine yorumlanmaz:

- Long ask fiyatından açılır, bid fiyatından kapanır. Short tersidir.
- Aynı dakikada hem stop hem hedef görülürse stop sayılır.
- Fiyat stopun üstünden atlarsa çıkış, atladığı mumun açılışından yazılır. Zarar 1R'yi geçebilir.
- Kayıtlı bir işlemin öncesine geri sarılamaz.
- Eksik dakikalar uydurulmaz, boşluk varsa boşluk görünür.
- Slippage, swap ve margin hesaplanmaz. Komisyonu oturum açarken sen girersin.

Bütün kurallar [teknik ayrıntılarda](docs/ayrintilar.md).

## Kendi bilgisayarında çalıştır

[Node.js 24](https://nodejs.org) gerekir. Hesap açman gerekmez, oturumların bilgisayarında kalır.

```bash
git clone https://github.com/AlgoWolfx/backtest.git
cd backtest
npm install
npm run data -- EURUSD --from=2026-10
npm start
```

Sonra tarayıcıda `http://localhost:3737` adresini aç. Dördüncü satır yalnızca EURUSD'nin son aylarını indirir. Sekiz paritenin 2020'den bugüne bütün verisi için `npm run data` çalıştır; yaklaşık bir buçuk saat sürer, yarıda kalırsa kaldığı yerden devam eder.

Windows'ta sonraki açılışlar için `Backtest.bat` dosyasına çift tıklaman yeterli.

## Geri bildirim

Hata bulduysan ya da bir fikrin varsa [issue aç](https://github.com/AlgoWolfx/backtest/issues). Hatalarda pariteyi, tarihi ve ne yaptığını yazarsan daha çabuk bulunur.

GXREPLAY, Yiğit Osman Bayrak'ın kişisel projesidir. React, TypeScript, [Lightweight Charts](https://github.com/tradingview/lightweight-charts) ve Node.js ile yazıldı.

<sub>Backtest sonuçları gelecekteki kazancı göstermez. GXREPLAY sinyal vermez, yatırım tavsiyesi sunmaz. TradingView ile bir bağlantısı yoktur.</sub>
