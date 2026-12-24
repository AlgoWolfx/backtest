import { describe, expect, it } from 'vitest';
import { dailyBars } from '../../shared/daily.js';
import { nyLocalToUtc, tradingDay } from '../../shared/nytime.js';

const ny = (s: string) => nyLocalToUtc(Date.parse(s + 'Z') / 1000);
const file = (rows: number[][]) => {
  const n = rows.length;
  const a = new Int32Array(9 * n);
  rows.forEach((r, i) => r.forEach((v, c) => (a[c * n + i] = v)));
  return [new Uint8Array(a.buffer), n] as const;
};

describe('günlük özet', () => {
  it('gün NY 17:00’de değişir; Pazar akşamı Pazartesi gününe aittir', () => {
    const mon = tradingDay(ny('2025-07-21T12:00'));
    const rows = [
      [ny('2025-07-20T17:00'), 10, 12, 9, 11],
      [ny('2025-07-21T16:59'), 11, 20, 5, 15],
      [ny('2025-07-21T17:00'), 15, 16, 14, 16],
    ];
    expect(dailyBars(...file(rows))).toEqual([
      [mon, 10, 20, 5, 15],
      [mon + 1, 15, 16, 14, 16],
    ]);
  });
  it('Cuma 17:00 sonrası artık mumlar gün sayılmaz', () => {
    const rows = [
      [ny('2025-07-18T16:00'), 1, 1, 1, 1],
      [ny('2025-07-18T17:01'), 9, 9, 9, 9],
    ];
    expect(dailyBars(...file(rows))).toHaveLength(1);
  });
});
