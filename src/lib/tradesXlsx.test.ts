import { expect, it } from 'vitest';
import type { Trade } from '../core/trading';
import { tradeSheets } from './tradesXlsx';
import { xlsx } from './xlsx';

const at = Date.UTC(2025, 0, 6, 15, 0) / 1000; // 10:00 NY
const trade = (extra: Partial<Trade>): Trade => ({ id: 'a', symbol: 'EURUSD', side: 'long', status: 'closed', orderType: 'market', createdAt: at, openedAt: at, closedAt: at + 3600, entry: 1.1, sl: null, tp: null, initialSl: 1.0985, lots: 1, ...extra });
const logs = [
  { id: 's1', name: 'Bir', initialBalance: 1000, trades: [trade({ id: 'b', closedAt: at + 9000, side: 'short', pnl: -50.5, r: -1, result: 'loss', exitReason: 'sl' }), trade({ exit: 1.103, pnl: 200, r: 2, result: 'win', exitReason: 'tp', note: '=1+1', review: { real: 'early', realNote: 'Haberde', reason: 'OB <b>&"', mistakes: ['FOMO', 'Kendi'], mistakeText: '', lesson: '', reviewedAt: 1 } }), trade({ id: 'c', status: 'open' })] },
  { id: 's2', name: 'İki', initialBalance: 500, trades: [trade({ pnl: 10, r: 0.5, result: 'win' })] },
];
const [list, summary] = tradeSheets(logs);
const get = (row: number, title: string) => list.rows[row][list.cols.findIndex((c) => c.title === title)];

it('her kapanmış işlem bir satır; bakiye oturum içinde birikir', () => {
  expect(list.rows).toHaveLength(3);
  for (const r of list.rows) expect(r).toHaveLength(list.cols.length);
  expect([0, 1, 2].map((i) => [get(i, 'No'), get(i, 'Oturum'), get(i, 'Bakiye (USD)')])).toEqual([[1, 'Bir', 1200], [2, 'Bir', 1149.5], [1, 'İki', 510]]);
  expect([get(0, 'Gerçekte tutar mıydın?'), get(0, 'Tutmama nedeni'), get(0, 'Hatalar')]).toEqual(['Erken kapatırdım', 'Haberde', 'FOMO, Kendi']);
  expect(get(0, 'Giriş zamanı (NY)')).toBeCloseTo(45663 + 10 / 24, 8); // 2025-01-06 10:00
});

it('özet sayfası toplamı tutar', () => {
  expect(summary.rows[0]).toEqual(['Genel', 'Bütün işlemler', 3, 66.7, 1.5, 159.5]);
  expect(summary.rows.filter((r) => r[0] === 'Hata').map((r) => r[1])).toEqual(['FOMO', 'Kendi']);
});

it('dosya geçerli bir zip; metinler formül değil metin, XML kaçışlı', () => {
  const b = xlsx([list, summary]);
  const text = new TextDecoder().decode(b);
  expect(text.startsWith('PK\u0003\u0004')).toBe(true);
  expect(text).toContain('t="inlineStr"><is><t xml:space="preserve">=1+1</t>');
  expect(text).toContain('OB &lt;b&gt;&amp;&quot;');
  expect(new DataView(b.buffer).getUint16(b.length - 12, true)).toBe(7); // 5 ortak dosya + 2 sayfa
});
