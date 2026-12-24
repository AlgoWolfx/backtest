import { describe, expect, it } from 'vitest';
import { getSymbol } from '../../shared/symbols.js';
import { planOrder, type OrderContext, type OrderForm } from './orderPlan';

const eur = getSymbol('EURUSD');
const ctx: OrderContext = { now: 1.1, autoStop: 0.001, slBuffer: 0, sizing: 'risk', lots: 1, riskPct: 1, balance: 100000 };
const form = (o: Partial<OrderForm> = {}): OrderForm => ({ side: 'long', kind: 'market', entry: null, sl: { by: 'pip', v: 10 }, tp: { by: 'r', v: 2 }, ...o });

describe('emir paneli hesabı', () => {
  it('long: %1 risk, 10 pip stop, 2R hedef', () => {
    const p = planOrder(eur, form(), ctx);
    expect(p).toMatchObject({ entry: 1.1, sl: 1.099, tp: 1.102, lots: 10, error: null });
    expect(p.risk).toBeCloseTo(1000, 6);
    expect(p.reward).toBeCloseTo(2000, 6);
    expect(p.rr).toBeCloseTo(2, 6);
  });
  it('short aynada: SL üstte, TP altta', () => {
    expect(planOrder(eur, form({ side: 'short' }), ctx)).toMatchObject({ sl: 1.101, tp: 1.098, error: null });
  });
  it('sabit lotta lot değişmez, risk stopa göre değişir', () => {
    const p = planOrder(eur, form({ sl: { by: 'pip', v: 25 } }), { ...ctx, sizing: 'lots', lots: 2 });
    expect(p.lots).toBe(2);
    expect(p.risk).toBeCloseTo(500, 6);
  });
  it('stop tamponu fiyatla verilen stopa eklenir, pip mesafesine eklenmez', () => {
    const c = { ...ctx, slBuffer: 2 };
    expect(planOrder(eur, form({ sl: { by: 'price', v: 1.099 } }), c).sl).toBe(1.0988);
    expect(planOrder(eur, form(), c).sl).toBe(1.099);
    expect(planOrder(eur, form({ sl: null }), c).sl).toBe(1.0988);
  });
  it('limit ve stop girişinin yönü denetlenir', () => {
    expect(planOrder(eur, form({ kind: 'limit', entry: 1.101 }), ctx).error).toMatch(/altında/);
    expect(planOrder(eur, form({ kind: 'stop', entry: 1.099 }), ctx).error).toMatch(/üstünde/);
    expect(planOrder(eur, form({ side: 'short', kind: 'limit', entry: 1.101 }), ctx).error).toBeNull();
  });
  it('limit ve stop seçilince önerilen giriş geçerli taraftadır', () => {
    for (const side of ['long', 'short'] as const) for (const kind of ['limit', 'stop'] as const) expect(planOrder(eur, form({ side, kind }), ctx).error).toBeNull();
  });
  it('ters taraftaki stop ve hedef emri engeller', () => {
    expect(planOrder(eur, form({ sl: { by: 'price', v: 1.101 } }), ctx).error).toMatch(/Stop girişin altında/);
    expect(planOrder(eur, form({ tp: { by: 'price', v: 1.09 } }), ctx).error).toMatch(/Hedef girişin üstünde/);
  });
  it('komisyon risk ve hedefe yansır', () => {
    const p = planOrder(eur, form(), { ...ctx, sizing: 'lots', lots: 1, commissionPerLot: 7 });
    expect(p.risk).toBeCloseTo(107, 6);
    expect(p.reward).toBeCloseTo(193, 6);
  });
});
