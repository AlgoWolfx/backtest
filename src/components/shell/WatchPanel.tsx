// Sağdaki izleme listesi ve sembol kartı (TradingView gibi). Fiyatlar replay anına aittir; 1m verisi yüklenmemiş
// paritelerde son kapanmış günün kapanışı soluk gösterilir, tıklayınca parite açılır ve canlanır.

import { useEffect, useRef, useState } from 'react';
import type { SymbolInfo } from '../../core/data';
import { dayQuote, type DayQuote } from '../../core/quotes';
import { fmtNy, fmtPrice } from '../../lib/format';
import { useDaily } from '../../lib/useDaily';
import { setSymbol, toggleRightPanel, useStore } from '../../store';
import { SymbolBadge } from '../common/SymbolBadge';
import { Icons } from '../common/icons';
import { leftText, useSessionNow } from '../replay/SessionStrip';

const GROUPS = [
  ['index', 'Endeksler'],
  ['forex', 'Forex'],
  ['metal', 'Metaller'],
] as const;

const tone = (v: number) => (v > 0 ? 'pos' : v < 0 ? 'neg' : '');
const signed = (v: number, digits: number) => (v < 0 ? '−' : '') + Math.abs(v).toFixed(digits);

/** Fiyat; son değişimde farklılaşan basamaklar yönün renginde (TradingView gibi). */
function Price({ value, digits, tint }: { value: number; digits: number; tint: boolean }) {
  const text = value.toFixed(digits);
  const last = useRef({ text, value });
  const [mark, setMark] = useState({ at: text.length, up: true });
  useEffect(() => {
    const p = last.current;
    if (p.text === text) return;
    let at = 0;
    while (at < text.length && text.length === p.text.length && text[at] === p.text[at]) at++;
    setMark({ at, up: value > p.value });
    last.current = { text, value };
  }, [text, value]);
  return (
    <>
      {text.slice(0, mark.at)}
      <span className={tint ? (mark.up ? 'pos' : 'neg') : ''}>{text.slice(mark.at)}</span>
    </>
  );
}

function Row({ info, q, on }: { info: SymbolInfo; q: DayQuote | null; on: boolean }) {
  return (
    <button
      className={`wl-row ${on ? 'on' : ''} ${q?.live ? '' : 'idle'}`}
      aria-pressed={on}
      disabled={!info.available}
      title={!info.available ? 'Bu paritenin verisi yok' : q?.live ? info.name : `${info.name}: önceki günün kapanışı. Tıklayınca parite açılır, fiyat replay ile akar.`}
      onClick={() => setSymbol(info.id)}
    >
      <SymbolBadge id={info.id} />
      <span>{info.id}</span>
      <span>{q ? <Price value={q.last} digits={info.digits} tint={q.live} /> : '—'}</span>
      <span className={q ? tone(q.change) : ''}>{q ? signed(q.change, info.digits) : ''}</span>
      <span className={q ? tone(q.change) : ''}>{q ? `${signed(q.pct, 2)}%` : ''}</span>
    </button>
  );
}

export function WatchPanel() {
  const symbols = useStore((s) => s.symbols);
  const current = useStore((s) => s.session!.symbol);
  const replayTime = useStore((s) => s.session!.replayTime);
  const data = useStore((s) => s.data);
  const daily = useDaily(symbols);
  const quoteOf = (s: SymbolInfo) => (s.meta ? dayQuote(data[s.id], daily[s.id], s.meta.scale, replayTime) : null);
  const info = symbols.find((s) => s.id === current);
  return (
    <aside className="watch" aria-label="İzleme listesi">
      <header className="watch-head">
        <b>İzleme listesi</b>
        <button className="icon-btn" title="İzleme listesini kapat" aria-label="İzleme listesini kapat" onClick={() => toggleRightPanel('watch')}>
          <Icons.close />
        </button>
      </header>
      <div className="wl-row wl-cols">
        <span>Sembol</span>
        <span>Son</span>
        <span>Değ</span>
        <span>Değ%</span>
      </div>
      <div className="watch-list">
        {GROUPS.map(([type, label]) => (
          <details key={type} open>
            <summary>
              <Icons.chevron /> {label}
            </summary>
            {symbols
              .filter((s) => s.type === type)
              .map((s) => (
                <Row key={s.id} info={s} q={quoteOf(s)} on={s.id === current} />
              ))}
          </details>
        ))}
      </div>
      {info && <SymbolCard info={info} q={quoteOf(info)} replayTime={replayTime} />}
    </aside>
  );
}

function SymbolCard({ info, q, replayTime }: { info: SymbolInfo; q: DayQuote | null; replayTime: number }) {
  const { active, next, now, go } = useSessionNow();
  const open = q?.time != null && replayTime - q.time <= 5 * 60;
  const at = q?.live && q.high! > q.low! ? ((q.last - q.low!) / (q.high! - q.low!)) * 100 : null;
  return (
    <section className="wl-card" aria-label={`${info.id} ayrıntısı`}>
      <header>
        <SymbolBadge id={info.id} />
        <div>
          <b>{info.id}</b>
          <span>{info.name}</span>
        </div>
      </header>
      <p className="wl-tags">
        <span>Dukascopy</span>
        <span className={open ? 'open' : ''}>{open ? 'Piyasa açık' : 'Piyasa kapalı'}</span>
      </p>
      {q && (
        <p className="wl-price">
          <b>{fmtPrice(q.last, info)}</b> <small>{info.quote}</small>{' '}
          <span className={tone(q.change)}>
            {q.change > 0 ? '+' : ''}
            {signed(q.change, info.digits)} {q.change > 0 ? '+' : ''}
            {signed(q.pct, 2)}%
          </span>
        </p>
      )}
      <p className="wl-time">{fmtNy(replayTime)} NY itibarıyla</p>
      {at != null && (
        <div className="wl-range">
          <div>
            <i style={{ left: `${at}%` }} />
          </div>
          <span>{fmtPrice(q!.low!, info)}</span>
          <span>Günün aralığı</span>
          <span>{fmtPrice(q!.high!, info)}</span>
        </div>
      )}
      {(active || next) && (
        <div className="wl-session">
          <b>{active ? active.def.name : 'Sıradaki seans'}</b>
          <p>{active ? `Bitmesine ${leftText(active.end - now)} var. Seans ${active.def.start} ile ${active.def.end} arası, New York saati.` : `${next!.def.name}, ${next!.def.start} New York saatinde başlıyor.`}</p>
          <button onClick={() => go(active ? active.def.end : next!.def.start)}>{active ? 'Seansın bitişine git' : 'Seansın başlangıcına git'}</button>
        </div>
      )}
    </section>
  );
}
