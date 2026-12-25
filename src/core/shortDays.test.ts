import { describe, expect, it } from 'vitest';
import { shortDays } from '../../scripts/gaps.mjs';

describe('yarım gün kontrolü', () => {
  it('1 dakikalık ve hiç gelmeyen hafta içi günü bulur, hafta sonunu ve tam günü saymaz', () => {
    const start = Date.UTC(2024, 10, 25) / 1000; // Pazartesi
    const minutes: Record<number, number> = { 5: 0, 6: 119, 7: 1, 9: 0 }; // Ct, Pz, Pt 2 Aralık, Ça 4 Aralık
    const t: number[] = [];
    for (let d = 0; d < 19; d++) for (let m = 0; m < (minutes[d] ?? 1435); m++) t.push(start + d * 86400 + m * 60);
    expect(shortDays(t, t.length)).toEqual(['2024-12-02:1', '2024-12-04:0']);
  });
});
