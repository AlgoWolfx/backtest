// Oturumlar ekranındaki "kaldığın mum" grafiği: açıklanmış son mumlar oturumla birlikte kaydedilir,
// böylece o ekran için sembolün megabaytlarca verisi indirilmez.

import { revealedCount, type M1Data } from './data';
import { bucketKey, type TF } from './timeframes';

export interface SessionPreview {
  tf: TF;
  scale: number;
  /** [zaman (UTC sn), açılış, yüksek, düşük, kapanış] */
  bars: number[][];
}

export function sessionPreview(d: M1Data, tf: TF, replayTime: number, max = 140): SessionPreview | null {
  const bars: number[][] = [];
  let key: number | null = null;
  for (let i = revealedCount(d, replayTime) - 1; i >= 0; i--) {
    const k = bucketKey(tf, d.t[i]);
    if (k !== key) {
      if (bars.length === max) break;
      key = k;
      bars.push([d.t[i], d.o[i], d.h[i], d.l[i], d.c[i]]);
      continue;
    }
    const b = bars[bars.length - 1];
    b[0] = d.t[i];
    b[1] = d.o[i];
    b[2] = Math.max(b[2], d.h[i]);
    b[3] = Math.min(b[3], d.l[i]);
  }
  return bars.length ? { tf, scale: d.scale, bars: bars.reverse() } : null;
}
