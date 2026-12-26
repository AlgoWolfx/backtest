# GXREPLAY

**B, gizli mum.** 16 pikselde dolu mumların arasında bir piksel boşluk kalıyor ve son mumun iki piksel genişliğindeki iç boşluğu iki zeminde de seçiliyor. A yönündeki dört çubuk ve C yönündeki oynat işaretine kıyasla B, sıradaki fiyat hareketinin henüz görünmediğini daha açık anlatıyor.

- Profilde dairesel kırpma için düz zemin kullandım. Maskelenebilir simgede işaretin en uzak pikseli merkezden 194,1 pikselden yakın, güvenli yarıçap 204,8 piksel.
- Rehberde oturum ekranının günlük grafiğine, sonuçlarda ilk üç sütuna odaklandım. Örnek hesap ibaresini panelin dışında tuttum.
- Önizlemeyi 1600 × 1776 piksel hazırladım. 404 çiziminde son kapanıştan sonraki bölümü boş bıraktım.
- Yeniden üretmek için Chrome ve Python ortamında Pillow, fonttools[woff] ve playwright ile şu komutu çalıştırın. Proje paketlerinde değişiklik gerekmez.

```sh
python gorseller/kaynak-kod/uret.py
```

## Kontrol

- [x] Adlar, ölçüler, dosya sınırları ve ICO içindeki 16, 32, 48 piksel sürümleri kontrol edildi.
- [x] PNG'ler açıldı, yerleşim ve Türkçe karakterler incelendi. Paylaşım başlıkları 300 piksel genişlikte okundu.
- [x] 16 piksel simge açık ve koyu zeminde kontrol edildi.
- [x] Eklenen yazıların kontrastı ana metinde 16,6:1 ve ikincil metinde 7,8:1. Özgün ekranların kendi arayüz renkleri bu ölçüme dahil değil.
- [x] Paneldeki sayılar ve metinler kaynak görüntülerle karşılaştırıldı. Yalnızca kırpma, ölçekleme ve çerçeve uygulandı.
- [x] Değişiklikler gorseller/ ile sınırlı.
