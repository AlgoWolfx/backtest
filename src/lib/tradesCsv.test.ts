import { expect, it } from 'vitest';
import type { Trade } from '../core/trading';
import { tradesCsv } from './tradesCsv';

const trade = (extra: Partial<Trade>): Trade => ({ id: 'a', symbol: 'EURUSD', side: 'long', status: 'closed', orderType: 'market', createdAt: 0, entry: 1.1, sl: null, tp: null, initialSl: null, lots: 1, ...extra });

it('kapanmış işlemler Türkçe Excel biçiminde, notlar bozulmadan', () => {
  const at = Date.UTC(2025, 0, 6, 15, 0) / 1000; // 10:00 NY
  const csv = tradesCsv([
    trade({ id: 'b', createdAt: at + 7200, closedAt: at + 9000, side: 'short', pnl: -50.5, r: -1, exitReason: 'sl', note: '=1+1' }),
    trade({ createdAt: at, openedAt: at, closedAt: at + 3600, initialSl: 1.0985, exit: 1.103, pnl: 200, r: 2, exitReason: 'tp', note: 'OB; "temiz"\nbekledim' }),
    trade({ id: 'c', status: 'open' }),
  ]);
  const [head, first, ...rest] = csv.split('\r\n');
  expect(head.startsWith('\uFEFFNo;Sembol;')).toBe(true);
  expect(first).toContain('1;EURUSD;Long;Market;2025-01-06 10:00;2025-01-06 11:00;');
  expect(first).toContain(';1,1;1,0985;;1,103;1;200,00;;2,00;"TP";');
  expect(first.endsWith(';"OB; ""temiz""\nbekledim"')).toBe(true);
  expect(rest).toHaveLength(1);
  expect(rest[0]).toContain(';-50,50;;-1,00;"SL";');
  expect(rest[0].endsWith(`;"'=1+1"`)).toBe(true);
});
