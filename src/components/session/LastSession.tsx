import { useEffect, useRef } from 'react';
import { getSymbol } from '../../../shared/symbols.js';
import { toNyLocal } from '../../../shared/nytime.js';
import { fmtDay, fmtMoney, fmtNy, fmtR } from '../../lib/format';
import { drawMiniChart } from '../../lib/miniChart';
import { openSession, type SessionSummary } from '../../store';
import { Account, signCls, Sparkline, summaryStats } from './SessionTable';

/** Son oturum: solda kaldığı mumdaki grafik, sağda gidişatı ve son işlemleri. */
export function LastSession({ s }: { s: SessionSummary }) {
  const st = summaryStats(s);
  const p = s.preview;
  const trades = [...(s.closedTrades ?? [])].sort((a, b) => (b.closedAt ?? 0) - (a.closedAt ?? 0)).slice(0, 5);
  return (
    <div className="desk">
      <section className="last" aria-label="Son oturum">
        <header>
          <div className="last-title">
            <h1 title={s.name}>{s.name}</h1>
            <p>
              {s.symbol} {p?.tf}, {fmtNy(s.replayTime)} New York
            </p>
          </div>
          <dl>
            <div>
              <dt>Bakiye</dt>
              <dd>{fmtMoney(s.balance)}</dd>
            </div>
          </dl>
        </header>
        {p ? <Chart preview={p} symbol={s.symbol} /> : <Sparkline initial={s.initialBalance} stats={st} />}
      </section>

      <section className="ticket" aria-label="Son oturumun gidişatı">
        <div className="ticket-page">
          <div className="last-net">
            <span>Net kâr / zarar</span>
            <b className={signCls(st.net)}>{fmtMoney(st.net, true)}</b>
            <span className="last-account">
              <Account s={s} />
            </span>
          </div>
          {st.trades > 0 ? (
            <>
              <dl className="last-stats">
                <div>
                  <dt>Toplam R</dt>
                  <dd className={signCls(st.totalR)}>{fmtR(st.totalR)}</dd>
                </div>
                <div>
                  <dt>Kazanma</dt>
                  <dd>%{st.winRate.toFixed(0)}</dd>
                </div>
                <div>
                  <dt>Kâr faktörü</dt>
                  <dd>{st.profitFactor == null ? '—' : Number.isFinite(st.profitFactor) ? st.profitFactor.toFixed(2) : '∞'}</dd>
                </div>
                <div>
                  <dt>Maks. düşüş</dt>
                  <dd>%{st.maxDrawdownPct.toFixed(2)}</dd>
                </div>
              </dl>
              {p && st.trades > 1 && <Sparkline initial={s.initialBalance} stats={st} />}
              <div className="last-trades">
                <h3>Son işlemler</h3>
                <ul>
                  {trades.map((t) => (
                    <li key={t.id}>
                      <span className={`side ${t.side}`}>{t.side === 'long' ? 'Long' : 'Short'}</span>
                      <span>{t.closedAt ? fmtDay(Math.floor(toNyLocal(t.closedAt) / 86400), false) : ''}</span>
                      <span className={signCls(t.r ?? 0)}>{fmtR(t.r)}</span>
                      <b className={signCls(t.pnl ?? 0)}>{fmtMoney(t.pnl ?? 0, true)}</b>
                    </li>
                  ))}
                </ul>
              </div>
            </>
          ) : (
            <p className="hint">Bu oturumda henüz kapanmış işlem yok.</p>
          )}
        </div>
        <footer>
          <button className="btn primary" onClick={() => openSession(s.id)}>
            Devam et
          </button>
        </footer>
      </section>
    </div>
  );
}

function Chart({ preview, symbol }: { preview: NonNullable<SessionSummary['preview']>; symbol: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current!;
    const ro = new ResizeObserver(() => drawMiniChart(c, preview.bars, { scale: preview.scale, digits: getSymbol(symbol).digits, step: 9, ahead: 0.12 }));
    ro.observe(c);
    return () => ro.disconnect();
  }, [preview, symbol]);
  return (
    <div className="last-chart">
      <canvas ref={ref} role="img" aria-label={`${symbol} ${preview.tf} grafiği, kaldığın mumda`} />
    </div>
  );
}
