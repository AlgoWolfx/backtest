// Oturumlar ekranındaki "kaldığın mum" grafiği: açıklanmış son mumlar oturumla birlikte kaydedilir,
// böylece o ekran için sembolün megabaytlarca verisi indirilmez.

import { tradingDay } from '../../shared/nytime.js';
import { revealedCount, type M1Data } from './data';
import { bucketKey, type TF } from './timeframes';

/** Günlük mum: [işlem günü, açılış, yüksek, düşük, kapanış] (bkz. shared/daily.js) */
export type Day = number[];

/** Yeni oturumda gösterilebilecek günler: yalnızca başlangıçtan önce kapanmış olanlar. */
export function closedDays(days: Day[], startTime: number): Day[] {
  const today = tradingDay(startTime);
  let n = days.length;
  while (n && days[n - 1][0] >= today) n--;
  return days.slice(0, n);
}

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
