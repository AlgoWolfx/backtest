import { expect, it } from 'vitest';
import data from './demo-data.json';

const PIP = 10;
/** Ana sayfadaki denemenin kuralı: stop 10, hedef 20 pip; aynı mumda önce stop. */
function play(at: number, side: 1 | -1) {
  const entry = data.bars[at - 1][3];
  for (const [, high, low] of data.bars.slice(at)) {
    if ((side > 0 ? entry - low : high - entry) >= 10 * PIP) return 'stop';
    if ((side > 0 ? high - entry : entry - low) >= 20 * PIP) return 'hedef';
  }
  return 'açık';
}

it('ana sayfadaki örnekte long kazanır, short stop olur; birkaç mum beklenince de', () => {
  for (const wait of [0, 1, 2, 3]) {
    expect(play(data.open + wait, 1)).toBe('hedef');
    expect(play(data.open + wait, -1)).toBe('stop');
  }
});
