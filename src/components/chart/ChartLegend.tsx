import { useEffect, useState } from 'react';
import type { MouseEventParams, Time } from 'lightweight-charts';
import { getSymbol } from '../../../shared/symbols.js';
import { ChartController } from '../../chart/ChartController';
import { sourceLabel } from '../../core/data';
import { tfInfo } from '../../core/timeframes';
import { fmtNy, fmtPrice, fmtShifted } from '../../lib/format';
import { luminance } from '../../lib/color';
import { cancelTicket, lastQuote, marketOrder, paneCfg, startTicket, useStore } from '../../store';
import { SymbolBadge } from '../common/SymbolBadge';

/** Mumun zaman etiketi: gün içi mumlarda NY saati, D/W/M mumlarda işlem günü tarihi. */
function barLabel(utc: number, chartTime: number, intraday: boolean) {
  return intraday ? fmtNy(utc) : fmtShifted(chartTime, false);
}

/** TradingView'daki gibi: imlecin altındaki mumun OHLC değerleri. */
export function ChartLegend({ c, pane, active }: { c: ChartController; pane: number; active: boolean }) {
  const symbol = useStore((s) => (s.session ? paneCfg(s.session, pane).symbol : undefined));
  const tf = useStore((s) => (s.session ? paneCfg(s.session, pane).tf : undefined));
  useStore((s) => s.session?.replayTime);
  const th = useStore((s) => s.chartTheme);
  const [L, setL] = useState<number | null>(null);

  useEffect(() => {
    const h = (p: MouseEventParams<Time>) => setL(p.logical ?? null);
    c.chart.subscribeCrosshairMove(h);
    return () => c.chart.unsubscribeCrosshairMove(h);
  }, [c]);

  if (!symbol || !tf) return null;
  const spec = getSymbol(symbol);
  const info = c.barInfo(L ?? c.lastK - c.winStart);
  const ti = tfInfo(tf);
  const src = c.d?.source;
  const sourceText = src ? sourceLabel(src) : '';
  // Gri / açık zeminde yeşil ve kırmızı yazı okunmaz: rakamlar o zaman yazı renginde kalır (TradingView gibi).
  const dark = luminance(th.background) < 0.03;
  const up = info ? info.bar.close >= info.bar.open : true;
  const tone = dark ? (up ? 'pos' : 'neg') : '';
  return (
    <div className="legend">
      <div className="legend-title">
        {th.showSymbol && (
          <>
            <SymbolBadge id={spec.id} /> <b>{spec.id}</b> <span>{spec.name}</span> <span>·</span>{' '}
          </>
        )}
        <span>
          {ti.label}
          {th.showSource ? ` · ${sourceText} bid${c.d?.ask ? ' (ask ayrı)' : ''}` : ''} · NY saati
        </span>
      </div>
      {info && (th.showOhlc || th.showChange) && (
        <div className="ohlc">
          <span className="muted">{barLabel(info.utc, info.bar.time, ti.intraday)}</span>
          {th.showOhlc && (
            <>
              <span>
                O<b className={tone}>{fmtPrice(info.bar.open, spec)}</b>
              </span>
              <span>
                H<b className={tone}>{fmtPrice(info.bar.high, spec)}</b>
              </span>
              <span>
                L<b className={tone}>{fmtPrice(info.bar.low, spec)}</b>
              </span>
              <span>
                C<b className={tone}>{fmtPrice(info.bar.close, spec)}</b>
              </span>
            </>
          )}
          {th.showChange && info.prevClose != null && (
            <span className={dark ? (info.bar.close >= info.prevClose ? 'pos' : 'neg') : ''}>
              {info.bar.close - info.prevClose >= 0 ? '+' : ''}
              {fmtPrice(info.bar.close - info.prevClose, spec)} ({(((info.bar.close - info.prevClose) / info.prevClose) * 100).toFixed(2)}%)
            </span>
          )}
          <span className="muted">
            {info.end - info.start} adet 1m{!info.complete ? ' · oluşuyor' : ''}
          </span>
          {info.filled > 0 && <span className="warn">{info.filled} dk Dukascopy dolgusu</span>}
        </div>
      )}
      {active && <QuickOrder />}
    </div>
  );
}

/** Grafiğin köşesindeki SAT / AL (TradingView gibi): son seçilen emir tipi ve boyutla; basınca SL ve TP grafikte seçilir. */
function QuickOrder() {
  const symbol = useStore((s) => s.session!.symbol);
  useStore((s) => s.data);
  const kind = useStore((s) => s.orderKind);
  const ticket = useStore((s) => s.ticket);
  const quote = lastQuote();
  if (!quote) return null;
  const spec = getSymbol(symbol);
  const order = (side: 'long' | 'short', quick: boolean) => {
    if (quick) return marketOrder(side);
    if (ticket && ticket.side === side && ticket.kind === kind) return cancelTicket();
    startTicket(side);
  };
  const hint = "grafikte SL ve TP noktalarını seç (Shift+tık: ATR'ye göre hızlı emir)";
  return (
    <div className="trade-btns" onMouseDown={(e) => e.stopPropagation()}>
      <button className={`sell ${ticket?.side === 'short' ? 'armed' : ''}`} onClick={(e) => order('short', e.shiftKey)} title={`Sat: ${hint}`}>
        <b>{fmtPrice(quote.bid, spec)}</b>SAT
      </button>
      <span title={`Spread (${spec.pipLabel})`}>{((quote.ask - quote.bid) / spec.pip).toFixed(1)}</span>
      <button className={`buy ${ticket?.side === 'long' ? 'armed' : ''}`} onClick={(e) => order('long', e.shiftKey)} title={`Al: ${hint}`}>
        <b>{fmtPrice(quote.ask, spec)}</b>AL
      </button>
    </div>
  );
}
