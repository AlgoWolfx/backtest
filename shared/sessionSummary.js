// Oturum listesindeki satır: oturumun kendisi megabaytlarca olabilir, özeti her zaman birkaç KB'tır.
// Sayılar src/core/stats.ts computeStats ile aynı tanımdadır (sessionSummary.test.ts ikisini karşılaştırır).

const CURVE_POINTS = 200; // eğri 280 px genişliğinde çizilir
const num = (v) => (Number.isFinite(v) ? v : 0);
const str = (v, max) => (typeof v === 'string' ? v.slice(0, max) : '');
const word = (v) => (typeof v === 'string' ? v.slice(0, 20) : null);

/** @param {any} s oturum dosyası */
export function summarizeSession(s) {
  const closed = (Array.isArray(s.trades) ? s.trades : []).filter((t) => t?.status === 'closed').sort((a, b) => (a.closedAt ?? 0) - (b.closedAt ?? 0));
  const initial = num(s.initialBalance);
  const balances = [initial];
  let [bal, peak, dd, wins, grossWin, grossLoss, totalR] = [initial, initial, 0, 0, 0, 0, 0];
  for (const t of closed) {
    const pnl = num(t.pnl);
    bal += pnl;
    balances.push(bal);
    peak = Math.max(peak, bal);
    if (peak > 0) dd = Math.max(dd, ((peak - bal) / peak) * 100);
    if (t.result === 'win') wins++;
    if (pnl > 0) grossWin += pnl;
    else grossLoss += pnl;
    totalR += num(t.r);
  }
  const step = Math.max(1, (balances.length - 1) / (CURVE_POINTS - 1));
  const curve = [];
  for (let i = 0; i < Math.min(balances.length, CURVE_POINTS); i++) curve.push(Math.round(balances[Math.round(i * step)] * 100) / 100);
  const bars = s.preview?.bars;
  return {
    id: str(s.id, 64),
    name: str(s.name, 200),
    symbol: str(s.symbol, 20),
    replayTime: num(s.replayTime),
    startTime: num(s.startTime),
    updatedAt: num(s.updatedAt),
    initialBalance: initial,
    balance: bal,
    stats: {
      trades: closed.length,
      wins,
      winRate: closed.length ? (wins / closed.length) * 100 : 0,
      net: bal - initial,
      totalR,
      profitFactor: grossLoss < 0 ? grossWin / -grossLoss : null,
      maxDrawdownPct: dd,
    },
    /** Bakiye eğrisi: başlangıç + kapanan işlemler (çok işlemde seyreltilir) */
    curve,
    /** Son kapanan 5 işlem, yeniden eskiye */
    lastTrades: closed.slice(-5).reverse().map((t) => ({ id: str(t.id, 64), side: t.side === 'short' ? 'short' : 'long', closedAt: num(t.closedAt), pnl: num(t.pnl), r: Number.isFinite(t.r) ? t.r : null })),
    accountStatus: word(s.account?.state?.status),
    accountType: word(s.account?.rules?.type),
    targetPct: Number.isFinite(s.account?.rules?.profitTargetPct) ? s.account.rules.profitTargetPct : null,
    preview: Array.isArray(bars) && bars.length <= 200 && JSON.stringify(s.preview).length < 20_000 ? s.preview : undefined,
  };
}
