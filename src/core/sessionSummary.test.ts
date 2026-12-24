import { describe, expect, it } from 'vitest';
import { summarizeSession } from '../../shared/sessionSummary.js';
import { computeStats } from './stats';
import type { Trade } from './trading';

const trade = (i: number, pnl: number, r: number | null): Trade => ({ id: 't' + i, symbol: 'EURUSD', side: i % 2 ? 'long' : 'short', status: 'closed', orderType: 'market', createdAt: i, openedAt: i, closedAt: 1000 - i, entry: 1, sl: null, tp: null, initialSl: null, lots: 1, pnl, r, result: pnl > 0 ? 'win' : pnl < 0 ? 'loss' : 'be' });
const make = (n: number) => Array.from({ length: n }, (_, i) => trade(i, ((i * 37) % 11) * 40 - 190, i % 5 ? ((i * 37) % 11) / 4 - 1 : null));
const session = (trades: unknown, extra = {}) => ({ id: 's1', name: 'Deneme', symbol: 'EURUSD', replayTime: 5, startTime: 1, updatedAt: 9, initialBalance: 10_000, trades, ...extra });

describe('oturum özeti', () => {
  it('istatistikler performans ekranıyla aynıdır', () => {
    for (const trades of [[], make(1), [...make(60), { ...trade(99, 500, 1), status: 'open' as const }]]) {
      const full = computeStats(trades, 10_000);
      const s = summarizeSession(session(trades));
      for (const k of Object.keys(s.stats) as (keyof typeof s.stats)[]) expect(s.stats[k] ?? null, k).toEqual(full[k] === null ? null : expect.closeTo(full[k], 6));
      expect(s.curve).toEqual([10_000, ...full.equity.map((e) => e.balance)]);
      expect(s.lastTrades.map((t: { id: string }) => t.id)).toEqual(full.equity.slice(-5).reverse().map((e) => 't' + (1000 - e.t)));
      expect(s.balance).toBeCloseTo(10_000 + full.net, 6);
    }
  });

  it('oturum ne kadar büyük olursa olsun özet küçük kalır; eğri ilk ve son bakiyeyi korur', () => {
    const trades = make(5000).map((t) => ({ ...t, id: 'x'.repeat(5000), note: 'y'.repeat(500) }));
    const s = summarizeSession(session(trades, { name: 'n'.repeat(1e6), preview: { tf: '1m', scale: 1, bars: [['z'.repeat(1e6)]] } }));
    expect(JSON.stringify(s).length).toBeLessThan(5000);
    expect([s.curve.length, s.curve[0], s.curve.at(-1)]).toEqual([200, 10_000, expect.closeTo(s.balance, 1)]);
  });

  it('bozuk alanlarda çökmez', () => {
    expect(summarizeSession(session([null, { status: 'closed', pnl: 'x' }], { initialBalance: null, preview: 3 })).stats.trades).toBe(1);
    expect(summarizeSession(session('yok')).stats.trades).toBe(0);
  });
});
