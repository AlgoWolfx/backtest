import { useState } from 'react';
import { computeStats, type PerfStats } from '../../core/stats';
import { fmtMoney, fmtNy, fmtR } from '../../lib/format';
import { deleteSession, openSession, type SessionSummary } from '../../store';
import { Icons } from '../common/icons';

export const signCls = (v: number) => (v > 0 ? 'pos' : v < 0 ? 'neg' : '');

export const summaryStats = (s: SessionSummary): PerfStats => computeStats(s.closedTrades ?? [], s.initialBalance);

/** Bakiye eğrisi (işlem başına); en az 2 işlemde çizilir. */
export function Sparkline({ initial, stats }: { initial: number; stats: PerfStats }) {
  const ys = [initial, ...stats.equity.map((e) => e.balance)];
  if (ys.length < 3) return <span className="spark-empty">{stats.trades ? '1 işlem' : 'Henüz işlem yok'}</span>;
  const W = 280;
  const H = 56;
  const lo = Math.min(...ys);
  const span = Math.max(...ys) - lo || 1;
  const y = (v: number) => (H - 4 - ((v - lo) / span) * (H - 8)).toFixed(1);
  const up = ys[ys.length - 1] >= initial;
  return (
    <svg className={`spark ${up ? 'up' : 'down'}`} viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" role="img" aria-label={`Bakiye eğrisi: ${fmtMoney(initial)} → ${fmtMoney(ys[ys.length - 1])}`}>
      <line x1="0" x2={W} y1={y(initial)} y2={y(initial)} />
      <polyline points={ys.map((v, i) => `${((i / (ys.length - 1)) * W).toFixed(1)},${y(v)}`).join(' ')} />
    </svg>
  );
}

interface Row {
  s: SessionSummary;
  st: PerfStats;
}
const COLUMNS: { id: string; label: string; value?: (r: Row) => number | string }[] = [
  { id: 'name', label: 'Oturum', value: (r) => r.s.name },
  { id: 'symbol', label: 'Parite', value: (r) => r.s.symbol },
  { id: 'time', label: 'Replay zamanı', value: (r) => r.s.replayTime },
  { id: 'curve', label: 'Bakiye eğrisi' },
  { id: 'net', label: 'Net K/Z', value: (r) => r.st.net },
  { id: 'r', label: 'R', value: (r) => r.st.totalR },
  { id: 'win', label: 'Kazanma', value: (r) => (r.st.trades ? r.st.winRate : -1) },
  { id: 'dd', label: 'Maks. düşüş', value: (r) => r.st.maxDrawdownPct },
  { id: 'account', label: 'Hesap' },
];

/** Oturumlar, izleme listesi gibi; ilk sıra son kaydedilendir, başlığa tıklayınca sıralanır. */
export function SessionTable({ rows }: { rows: Row[] }) {
  const [sort, setSort] = useState<{ id: string; dir: 1 | -1 } | null>(null);
  const value = COLUMNS.find((c) => c.id === sort?.id)?.value;
  const sorted = !sort || !value ? rows : [...rows].sort((a, b) => {
    const [x, y] = [value(a), value(b)];
    return sort.dir * (typeof x === 'string' ? x.localeCompare(String(y), 'tr') : x - Number(y));
  });
  // Sayılar önce büyükten küçüğe, adlar A'dan Z'ye; üçüncü tıklama ilk sıraya döner
  const toggle = (id: string) => {
    const first = id === 'name' || id === 'symbol' ? 1 : -1;
    setSort(sort?.id !== id ? { id, dir: first } : sort.dir === first ? { id, dir: first === 1 ? -1 : 1 } : null);
  };

  return (
    <div className="st-wrap">
      <table className="st">
        <thead>
          <tr>
            {COLUMNS.map((c) => (
              <th key={c.id} className={`st-${c.id}`} aria-sort={sort?.id === c.id ? (sort.dir === 1 ? 'ascending' : 'descending') : undefined}>
                {c.value ? (
                  <button onClick={() => toggle(c.id)}>
                    {c.label}
                    {sort?.id === c.id && <i>{sort.dir === 1 ? '↑' : '↓'}</i>}
                  </button>
                ) : (
                  c.label
                )}
              </th>
            ))}
            <th aria-label="Sil" />
          </tr>
        </thead>
        <tbody>
          {sorted.map(({ s, st }) => (
            <tr key={s.id} onClick={() => openSession(s.id)}>
              <td className="st-name">
                <button title={s.name} aria-label={`${s.name} oturumunu aç`}>
                  {s.name}
                </button>
              </td>
              <td className="st-symbol">{s.symbol}</td>
              <td className="st-time">{fmtNy(s.replayTime)}</td>
              <td className="st-curve">
                <Sparkline initial={s.initialBalance} stats={st} />
              </td>
              <td className={`st-net ${signCls(st.net)}`}>
                <b>{fmtMoney(st.net, true)}</b>
              </td>
              <td className={`st-r ${signCls(st.totalR)}`}>{st.trades ? fmtR(st.totalR) : '—'}</td>
              <td className="st-win">
                {st.trades ? `%${st.winRate.toFixed(0)}` : '—'}
                {st.trades > 0 && <small>{st.trades} işlem</small>}
              </td>
              <td className="st-dd">{st.trades ? `%${st.maxDrawdownPct.toFixed(2)}` : '—'}</td>
              <td className="st-account">
                <Account s={s} />
              </td>
              <td className="st-del">
                <button
                  className="icon-btn"
                  title="Oturumu sil"
                  aria-label={`${s.name} oturumunu sil`}
                  onClick={(e) => {
                    e.stopPropagation();
                    if (window.confirm(`"${s.name}" oturumu silinsin mi?`)) deleteSession(s.id);
                  }}
                >
                  <Icons.trash />
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** Fon hesabında hedefe ne kadar kaldığı; bitmişse sonucu. */
export function Account({ s }: { s: SessionSummary }) {
  if (s.accountStatus === 'passed') return <span className="pill win">Geçti</span>;
  if (s.accountStatus === 'failed') return <span className="pill loss">Patladı</span>;
  if (s.accountType !== 'prop') return <>Kişisel</>;
  if (!s.targetPct) return <>Fonlu hesap</>;
  const done = Math.max(0, Math.min(100, ((s.balance - s.initialBalance) / ((s.initialBalance * s.targetPct) / 100)) * 100));
  return (
    <span className="st-goal" title={`Hedef +%${s.targetPct}: ${fmtMoney(s.initialBalance * (1 + s.targetPct / 100))}`}>
      <i>
        <i style={{ transform: `scaleX(${done / 100})` }} />
      </i>
      Hedef %{done.toFixed(0)}
    </span>
  );
}
