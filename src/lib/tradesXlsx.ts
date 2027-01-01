import { toNyLocal } from '../../shared/nytime.js';
import { mistakeBreakdown, realBreakdown, realLabel } from '../core/review';
import { breakdown, closedTrades, sessionOf, SESSIONS, weekdayOf, WEEKDAYS, type BreakdownRow } from '../core/stats';
import { entryTime, type Trade } from '../core/trading';
import { reasonLabel } from './format';
import { saveFile } from './csv';
import { xlsx, type Sheet } from './xlsx';

/** Bir oturumun kapanmış işlemleri (işlem kaydı ve Excel bunlardan oluşur). */
export interface TradeLog {
  id: string;
  name: string;
  initialBalance: number;
  trades: Trade[];
}

/** NY duvar saati, Excel'in gün sayısıyla (1899-12-30'dan beri). */
const excelDate = (utc?: number) => (utc ? toNyLocal(utc) / 86400 + 25569 : null);
const round = (v: number | null | undefined, d: number) => (v == null ? null : +v.toFixed(d));

export const sideLabel = (t: Trade) => (t.side === 'long' ? 'Long' : 'Short');
export const mistakeText = (t: Trade) => (t.review?.mistakes ?? []).join(', ');

const TRADE_COLS: Sheet['cols'] = [
  { title: 'No', width: 6, style: 'num' },
  { title: 'Oturum', width: 22 },
  { title: 'Parite', width: 9 },
  { title: 'Yön', width: 7 },
  { title: 'Emir', width: 8 },
  { title: 'Giriş zamanı (NY)', width: 17, style: 'date' },
  { title: 'Çıkış zamanı (NY)', width: 17, style: 'date' },
  { title: 'Süre (dk)', width: 9, style: 'num' },
  { title: 'Seans', width: 14 },
  { title: 'Giriş', width: 11, style: 'num' },
  { title: 'Stop', width: 11, style: 'num' },
  { title: 'Hedef', width: 11, style: 'num' },
  { title: 'Çıkış', width: 11, style: 'num' },
  { title: 'Lot', width: 8, style: 'num' },
  { title: 'Net K/Z (USD)', width: 14, style: 'money' },
  { title: 'Komisyon (USD)', width: 14, style: 'num' },
  { title: 'R', width: 9, style: 'r' },
  { title: 'Sonuç', width: 8 },
  { title: 'Kapanış', width: 12 },
  { title: 'Bakiye (USD)', width: 13, style: 'num' },
  { title: 'Gerçekte tutar mıydın?', width: 22 },
  { title: 'Tutmama nedeni', width: 30 },
  { title: 'Kalite (1-5)', width: 11, style: 'num' },
  { title: 'Giriş nedeni', width: 36 },
  { title: 'Hatalar', width: 28 },
  { title: 'Hata notu', width: 36 },
  { title: 'Ders', width: 36 },
  { title: 'Not', width: 36 },
];

function tradeRows(log: TradeLog) {
  let balance = log.initialBalance;
  return closedTrades(log.trades).map((t, i) => {
    const r = t.review;
    balance += t.pnl ?? 0;
    return [
      i + 1, log.name, t.symbol, sideLabel(t), t.orderType === 'market' ? 'Market' : t.orderType === 'limit' ? 'Limit' : 'Stop',
      excelDate(entryTime(t)), excelDate(t.closedAt), t.closedAt ? Math.round((t.closedAt - entryTime(t)) / 60) : null, sessionOf(entryTime(t)),
      t.entry, t.initialSl, t.tp, t.exit, t.lots,
      round(t.pnl, 2), round(t.commission, 2), round(t.r, 2), t.result === 'win' ? 'Win' : t.result === 'loss' ? 'Loss' : 'BE', reasonLabel(t.exitReason), round(balance, 2),
      realLabel(t), r?.realNote, r?.rating, r?.reason, mistakeText(t), r?.mistakeText, r?.lesson, t.note,
    ];
  });
}

/** 1. sayfa: her işlem bir satır. 2. sayfa: hata, seans, parite vb. dökümleri. */
export function tradeSheets(logs: TradeLog[]): Sheet[] {
  const all = logs.flatMap((l) => l.trades);
  const groups: [string, BreakdownRow[]][] = [
    ['Genel', breakdown(all, () => 'Bütün işlemler')],
    ['Gerçekte tutar mıydın?', realBreakdown(all)],
    ['Hata', mistakeBreakdown(all)],
    ['Seans (NY)', breakdown(all, (t) => sessionOf(entryTime(t)), SESSIONS)],
    ['Gün (NY)', breakdown(all, (t) => weekdayOf(entryTime(t)), WEEKDAYS)],
    ['Parite', breakdown(all, (t) => t.symbol)],
    ['Yön', breakdown(all, sideLabel)],
    ['Oturum', logs.flatMap((l) => breakdown(l.trades, () => l.name))],
  ];
  return [
    { name: 'İşlemler', cols: TRADE_COLS, rows: logs.flatMap(tradeRows) },
    {
      name: 'Özet',
      cols: [{ title: 'Grup', width: 24 }, { title: 'Kalem', width: 28 }, { title: 'İşlem', width: 9, style: 'num' }, { title: 'Kazanma', width: 11, style: 'pct' }, { title: 'Toplam R', width: 12, style: 'r' }, { title: 'Net K/Z (USD)', width: 16, style: 'money' }],
      rows: groups.flatMap(([g, rows]) => rows.map((r) => [g, r.key, r.trades, round(r.winRate, 1), round(r.totalR, 2), round(r.net, 2)])),
    },
  ];
}

export function downloadTrades(name: string, logs: TradeLog[]) {
  saveFile(`${name.replace(/[^\p{L}\d_-]+/gu, '_')}_islemler.xlsx`, new Blob([xlsx(tradeSheets(logs))], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }));
}
