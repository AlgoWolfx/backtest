# Ana sayfa: özellikler tek tek, sonda hepsi bir arada

## Amaç

Ziyaretçi GXREPLAY'in ne yaptığını TradingView'ın özellik sayfasındaki gibi sırayla görsün.
Şimdiki filmlerde seans kutuları, True Day Open ve emir paneli birlikte açık; karışık duruyor.

## Kurallar

- Her film gerçek panelden çekilir ve temiz grafikle başlar; yalnızca kendi özelliğini gösterir.
- Bütün katmanlar yalnızca son filmde bir aradadır.
- Site mavi kullanmaz; yeşil ve kırmızı fiyat, yön ve kâr / zarar içindir. Panelin kendi renkleri değişmez.
- Uydurma sayı, yorum ya da kullanıcı sayısı yok. Örnek oturumun sonuçları örnek diye yazılır.
- Filmler yalnızca ekrandayken yüklenir ve oynar, durdurulabilir; hareket azaltılmışsa ilk kare durur.

## Sıra

| Film | Dosya | Grafikte görünen |
| --- | --- | --- |
| Mum mum replay | `replay` | yalnızca mumlar |
| New York AM killzone | `killzone` | NY AM kutusu, high ve low çizgisi |
| Hazır şablonlar | `tpl` | temiz grafikte Bull OB, killzone yok |
| Emir ve risk | `order` | emir paneli, stop ve hedef |
| Çoklu ekran | `four` | dört temiz grafik |
| Fon hesabı kuralları | `fon` | hesap ayarları |
| Performans ve günlük | `perf` | örnek oturumun sonuçları |
| Hepsi bir arada | `panel` | killzone, şablon, emir, +2R kapanış |

Açılıştaki oynanabilir deneme kalır, NY AM gölgesi kalkar. Veri, sorular, kapanış ve alt bölüm kalır.
Son film en büyüğüdür, altında kayıt düğmesi durur. Düzen tam genişlik ile yan yana arasında değişir.

## Yaklaşımlar

- **Alt alta büyük filmler (seçilen):** TradingView'a en yakın, telefonda da aynı çalışır.
- Sabit film, kaydırdıkça değişir: etkileyici, telefonda zor kullanılır.
- Sekmeler: kısa sayfa, ama çoğu özellik gizli kalır.
