// 1m veri dosyasından günlük mum özeti (NY 17:00 günü). Yeni oturum ekranı bunu kullanır: ~60 KB, dosyanın kendisi ~93 MB.
import { tradingDay } from './nytime.js';

/**
 * @param {Uint8Array} raw 1m dosyası (en az ilk beş Int32 sütunu: t, o, h, l, c)
 * @param {number} n mum sayısı
 * @returns {number[][]} [işlem günü (1970'ten beri gün), açılış, yüksek, düşük, kapanış]; hafta sonu artıkları atılır
 */
export function dailyBars(raw, n) {
  const a = raw.byteOffset % 4 ? new Int32Array(raw.slice(0, 20 * n).buffer) : new Int32Array(raw.buffer, raw.byteOffset, 5 * n);
  /** @type {number[][]} */
  const out = [];
  let hour = -1;
  let day = 0;
  for (let i = 0; i < n; i++) {
    const h = Math.floor(a[i] / 3600);
    if (h !== hour) {
      hour = h;
      day = tradingDay(a[i]); // gün yalnızca saat başında değişir
    }
    const [hi, lo, c] = [a[2 * n + i], a[3 * n + i], a[4 * n + i]];
    const b = out[out.length - 1];
    if (!b || b[0] !== day) out.push([day, a[n + i], hi, lo, c]);
    else {
      if (hi > b[2]) b[2] = hi;
      if (lo < b[3]) b[3] = lo;
      b[4] = c;
    }
  }
  return out.filter(([d]) => (d + 4) % 7 !== 0 && (d + 4) % 7 !== 6);
}
