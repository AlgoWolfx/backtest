// Emir panelinin hesabı: formdaki değerlerden giriş, SL, TP, lot, risk ve hedef tutarı.

import type { SymbolSpec } from '../../shared/symbols.js';
import { decideLots, stopRiskPerLot, usdPerPriceUnit, widenStop, type Side } from './trading';

export interface OrderForm {
  side: Side;
  kind: 'market' | 'limit' | 'stop';
  /** Limit / stop giriş fiyatı; null = anlık fiyatın doğru tarafında, yarım stop mesafesi ötede */
  entry: number | null;
  /** null = ATR'ye göre otomatik mesafe */
  sl: { by: 'price' | 'pip'; v: number } | null;
  tp: { by: 'price' | 'r'; v: number };
}

export interface OrderContext {
  /** Bu yönde anlık açılış fiyatı (long ask, short bid) */
  now: number;
  /** Otomatik stop mesafesi (fiyat) */
  autoStop: number;
  slBuffer: number;
  sizing: 'risk' | 'lots';
  lots: number;
  riskPct: number;
  balance: number;
  commissionPerLot?: number;
}

export interface OrderPlan {
  entry: number;
  sl: number;
  tp: number;
  stopPips: number;
  rr: number;
  lots: number | null;
  /** Stopta kaybedilecek ve hedefte kazanılacak tutar (USD, komisyon dahil) */
  risk: number;
  reward: number;
  error: string | null;
}

export function planOrder(spec: SymbolSpec, f: OrderForm, c: OrderContext): OrderPlan {
  const dir = f.side === 'long' ? 1 : -1;
  const round = (p: number) => Math.round(p * 10 ** spec.digits) / 10 ** spec.digits;
  const entry = f.kind === 'market' ? c.now : round(f.entry ?? c.now + (f.kind === 'limit' ? -dir : dir) * c.autoStop * 0.5);
  const auto = () => widenStop(spec, f.side, entry - dir * c.autoStop, c.slBuffer);
  // Tampon, grafikte tıklanan stop gibi yalnızca fiyatla verilen (ve otomatik) stopa eklenir; pip mesafesi olduğu gibi kalır.
  const sl = round(!f.sl ? auto() : f.sl.by === 'price' ? widenStop(spec, f.side, f.sl.v, c.slBuffer) : entry - dir * f.sl.v * spec.pip);
  const dist = (entry - sl) * dir;
  const tp = round(f.tp.by === 'price' ? f.tp.v : entry + dir * Math.abs(dist) * f.tp.v);
  const plan: OrderPlan = { entry, sl, tp, stopPips: dist / spec.pip, rr: dist ? ((tp - entry) * dir) / dist : 0, lots: null, risk: 0, reward: 0, error: null };

  const long = f.side === 'long';
  if (f.kind !== 'market') {
    const below = long === (f.kind === 'limit');
    if (below ? entry >= c.now : entry <= c.now) return { ...plan, error: `${long ? 'Buy' : 'Sell'} ${f.kind === 'limit' ? 'Limit' : 'Stop'} girişi anlık fiyatın ${below ? 'altında' : 'üstünde'} olmalı.` };
  }
  if (!(dist > 0)) return { ...plan, error: `Stop girişin ${long ? 'altında' : 'üstünde'} olmalı.` };
  if (!((tp - entry) * dir > 0)) return { ...plan, error: `Hedef girişin ${long ? 'üstünde' : 'altında'} olmalı.` };

  const dec = decideLots(spec, { mode: c.sizing, lots: c.lots, riskPct: c.riskPct, balance: c.balance, entry, sl, commissionPerLot: c.commissionPerLot });
  if (dec.error != null) return { ...plan, error: dec.error };
  const fee = (c.commissionPerLot ?? 0) * dec.lots;
  return {
    ...plan,
    lots: dec.lots,
    risk: stopRiskPerLot(spec, entry, sl) * dec.lots + fee,
    reward: Math.abs(tp - entry) * usdPerPriceUnit(spec, tp) * dec.lots - fee,
  };
}
