import { closedTrades, sessionOf } from '../core/stats';
import { entryTime, type Trade } from '../core/trading';
import { fmtNyShort, reasonLabel } from './format';

const HEAD = ['No', 'Sembol', 'Yön', 'Emir', 'Giriş zamanı (NY)', 'Çıkış zamanı (NY)', 'Seans', 'Giriş', 'Stop', 'Hedef', 'Çıkış', 'Lot', 'Net K/Z (USD)', 'Komisyon (USD)', 'R', 'Kapanış', 'Kalite (1-5)', 'Giriş nedeni', 'Hatalar', 'Ders', 'Not'];

/** Ondalık virgül: Türkçe Excel noktalı sayıyı metin ya da tarih sayar. */
const num = (v: number | null | undefined, digits?: number) => (v == null ? '' : String(digits == null ? +v.toFixed(6) : v.toFixed(digits)).replace('.', ','));
/** Tırnaklar korunur; = + - @ ile başlayan yazı formül sayılmasın diye başına ' konur. */
const text = (v = '') => `"${v.replace(/^[=+\-@\t]/, "'$&").replaceAll('"', '""')}"`;

/** Kapanmış işlemler, Türkçe Excel'in çift tıklamayla açtığı biçimde: noktalı virgül, ondalık virgül, BOM. */
export function tradesCsv(trades: Trade[]): string {
  const rows = closedTrades(trades).map((t, i) => [
    i + 1,
    t.symbol,
    t.side === 'long' ? 'Long' : 'Short',
    t.orderType === 'market' ? 'Market' : t.orderType === 'limit' ? 'Limit' : 'Stop',
    fmtNyShort(entryTime(t)),
    t.closedAt ? fmtNyShort(t.closedAt) : '',
    text(sessionOf(entryTime(t))),
    num(t.entry),
    num(t.initialSl),
    num(t.tp),
    num(t.exit),
    num(t.lots),
    num(t.pnl, 2),
    num(t.commission, 2),
    num(t.r, 2),
    text(reasonLabel(t.exitReason)),
    t.review?.rating ?? '',
    text(t.review?.reason),
    text([...(t.review?.mistakes ?? []), t.review?.mistakeText].filter(Boolean).join(', ')),
    text(t.review?.lesson),
    text(t.note),
  ]);
  return '\uFEFF' + [HEAD, ...rows].map((r) => r.join(';')).join('\r\n');
}
