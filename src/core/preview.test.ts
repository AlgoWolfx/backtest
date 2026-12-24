import { describe, expect, it } from 'vitest';
import { nyLocalToUtc } from '../../shared/nytime.js';
import { niceStep } from '../lib/miniChart';
import type { M1Data } from './data';
import { sessionPreview } from './preview';
import { DEFAULT_SESSIONS, sessionStrip, stripMinute } from './sessions';

const at = (s: string) => nyLocalToUtc(Date.parse(s + 'Z') / 1000);
const t0 = at('2025-07-22T09:30');
/** Her dakika 1 puan yükselen mumlar: i. mum i → i+1, fitiller ±10 */
const data = (n: number) => {
  const f = (g: (i: number) => number) => Int32Array.from({ length: n }, (_, i) => g(i));
  return { n, scale: 100, t: f((i) => t0 + i * 60), o: f((i) => i), h: f((i) => i + 10), l: f((i) => i - 10), c: f((i) => i + 1) } as unknown as M1Data;
};

describe('sessionPreview', () => {
  it('son mumlar zaman dilimine göre birleşir, yarım mum yarım kalır', () => {
    expect(sessionPreview(data(60), '5m', t0 + 12 * 60)).toEqual({
      tf: '5m',
      scale: 100,
      bars: [
        [t0, 0, 14, -10, 5],
        [t0 + 300, 5, 19, -5, 10],
        [t0 + 600, 10, 21, 0, 12],
      ],
    });
  });
  it('replay zamanından sonrası yazılmaz', () => {
    const p = sessionPreview(data(60), '1m', t0 + 20 * 60)!;
    expect(p.bars).toHaveLength(20);
    expect(Math.max(...p.bars.map((b) => b[0]))).toBe(t0 + 19 * 60);
  });
  it('mum sayısı sınırlıdır; açıklanmış mum yoksa null', () => {
    expect(sessionPreview(data(60), '1m', t0 + 3600, 7)!.bars).toHaveLength(7);
    expect(sessionPreview(data(60), '1m', t0)).toBeNull();
  });
});

describe('gün şeridi', () => {
  const part = (id: string) => sessionStrip(DEFAULT_SESSIONS).filter((p) => p.def.id === id).map((p) => [p.from, p.to, p.end, p.label]);
  it('gün NY 17:00’de başlar', () => {
    expect(stripMinute(at('2025-07-22T17:00'))).toBe(0);
    expect(stripMinute(at('2025-07-22T16:59'))).toBe(1439);
    expect(stripMinute(at('2025-01-22T10:45'))).toBe(17 * 60 + 45);
  });
  it('gece yarısına kadar süren seans tek parça, 17:00’yi aşan iki parça', () => {
    expect(part('asia')).toEqual([[180, 420, 420, true]]);
    expect(part('cbdr')).toEqual([
      [1260, 1440, 1620, false],
      [0, 180, 180, true],
    ]);
  });
  it('gizli ve geçersiz seans şeritte yok', () => {
    const [a, b] = DEFAULT_SESSIONS;
    expect(sessionStrip([{ ...a, show: false }, { ...b, start: 'x' }])).toEqual([]);
  });
});

it('fiyat ekseni okunur aralıklarla bölünür', () => {
  expect(niceStep(430, 5)).toBe(100);
  expect(niceStep(1200, 5)).toBe(250);
  expect(niceStep(0.9, 5)).toBeCloseTo(0.2);
});
