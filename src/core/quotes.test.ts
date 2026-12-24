import { describe, expect, it } from 'vitest';
import type { M1Data } from './data';
import { dayQuote } from './quotes';

const at = (iso: string) => Date.parse(iso) / 1000;
/** [zaman, yüksek, düşük, kapanış] */
const data = (rows: [string, number, number, number][]): M1Data => {
  const col = (f: (r: [string, number, number, number]) => number) => Int32Array.from(rows, f);
  return { n: rows.length, scale: 10, t: col((r) => at(r[0])), o: col((r) => r[3]), h: col((r) => r[1]), l: col((r) => r[2]), c: col((r) => r[3]) } as unknown as M1Data;
};
// Kış saati: NY 17:00 = 22:00 UTC. 8 Ocak 2025 Çarşamba günü 7 Ocak 22:00 UTC'de başlar.
const d = data([
  ['2025-01-07T21:59:00Z', 1010, 990, 1000],
  ['2025-01-07T22:00:00Z', 1015, 1001, 1005],
  ['2025-01-08T14:30:00Z', 1100, 1000, 1050],
  ['2025-01-08T14:31:00Z', 2000, 500, 1500],
]);

describe('izleme listesi fiyatı', () => {
  it('yüklü paritede replay anındaki fiyatı ve NY 17:00 gününün değişimini verir, sonraki mumu görmez', () => {
    expect(dayQuote(d, null, 10, at('2025-01-08T14:31:00Z'))).toEqual({ last: 105, change: 5, pct: 5, live: true, high: 110, low: 100, time: at('2025-01-08T14:30:00Z') });
  });
  it('gün 17:00de döner: dünün son mumunda dünün aralığı', () => {
    expect(dayQuote(d, null, 10, at('2025-01-07T22:00:00Z'))).toMatchObject({ last: 100, change: 0, high: 101, low: 99 });
  });
  it('yüklü olmayan paritede yalnızca kapanmış günleri kullanır', () => {
    const wed = Date.UTC(2025, 0, 8) / 86400_000;
    const days = [[wed - 2, 0, 0, 0, 900], [wed - 1, 0, 0, 0, 990], [wed, 0, 0, 0, 5000]];
    expect(dayQuote(undefined, days, 10, at('2025-01-08T14:30:00Z'))).toEqual({ last: 99, change: 9, pct: 10, live: false });
    expect(dayQuote(undefined, days.slice(1), 10, at('2025-01-08T14:30:00Z'))).toBeNull();
    expect(dayQuote(undefined, null, 10, at('2025-01-08T14:30:00Z'))).toBeNull();
  });
});
