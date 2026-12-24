// İzleme listesi fiyatları: replay anındaki son fiyat ve işlem günü (NY 17:00) değişimi. Geleceğe bakmaz.

import { nyLocalToUtc, tradingDay } from '../../shared/nytime.js';
import { revealedCount, upperBound, type M1Data } from './data';
import { closedDays, type Day } from './preview';

export interface DayQuote {
  last: number;
  change: number;
  /** % değişim */
  pct: number;
  /** true: 1m verisi yüklü, fiyat replay anına ait. false: yalnızca son kapanmış günün kapanışı biliniyor */
  live: boolean;
  /** Yalnızca live iken: günün şu ana kadarki aralığı ve son mumun zamanı */
  high?: number;
  low?: number;
  time?: number;
}

const quote = (last: number, prev: number, scale: number) => ({ last: last / scale, change: (last - prev) / scale, pct: prev ? ((last - prev) / prev) * 100 : 0 });

export function dayQuote(d: M1Data | undefined, days: Day[] | null | undefined, scale: number, replayTime: number): DayQuote | null {
  const n = d ? revealedCount(d, replayTime) : 0;
  if (d && n) {
    const time = d.t[n - 1];
    const from = upperBound(d.t, nyLocalToUtc(tradingDay(time) * 86400 - 7 * 3600) - 1, 0, n);
    let high = -Infinity;
    let low = Infinity;
    for (let i = from; i < n; i++) {
      if (d.h[i] > high) high = d.h[i];
      if (d.l[i] < low) low = d.l[i];
    }
    return { ...quote(d.c[n - 1], from ? d.c[from - 1] : d.o[from], d.scale), live: true, high: high / d.scale, low: low / d.scale, time };
  }
  const [prev, last] = days ? closedDays(days, replayTime).slice(-2) : [];
  return last ? { ...quote(last[4], prev[4], scale), live: false } : null;
}
