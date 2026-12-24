import { describe, expect, it } from 'vitest';
import { packBars, unpackBars } from '../../shared/barpack.js';

describe('veri paketleme', () => {
  it('açılan veri aslıyla bayt bayt aynıdır (eksi farklar ve uç değerler dahil)', () => {
    const n = 500;
    const ints = new Int32Array(9 * n);
    for (let k = 0; k < ints.length; k++) ints[k] = Math.imul(k + 1, 2654435761);
    const raw = new Uint8Array(37 * n);
    raw.set(new Uint8Array(ints.buffer));
    for (let i = 0; i < n; i++) raw[36 * n + i] = i % 2;
    expect(Array.from(unpackBars(packBars(raw)))).toEqual(Array.from(raw));
  });
});
