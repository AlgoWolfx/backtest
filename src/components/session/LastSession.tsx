import { useEffect, useRef } from 'react';
import { getSymbol } from '../../../shared/symbols.js';
import { fmtMoney, fmtNy, fmtR } from '../../lib/format';
import { drawMiniChart } from '../../lib/miniChart';
import { openSession, type SessionSummary } from '../../store';
import { signCls, Sparkline, summaryStats } from './SessionTable';

/** Son oturum: kaldığı mumdaki grafik ve tek tıkla devam. */
export function LastSession({ s }: { s: SessionSummary }) {
  const st = summaryStats(s);
  const p = s.preview;
  return (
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
            <dt>Net</dt>
            <dd className={signCls(st.net)}>{fmtMoney(st.net, true)}</dd>
          </div>
          <div>
            <dt>Toplam R</dt>
            <dd className={signCls(st.totalR)}>{st.trades ? fmtR(st.totalR) : 'İşlem yok'}</dd>
          </div>
        </dl>
        <button className="btn primary" onClick={() => openSession(s.id)}>
          Devam et
        </button>
      </header>
      {p ? <Chart preview={p} symbol={s.symbol} /> : <Sparkline initial={s.initialBalance} stats={st} />}
    </section>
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
