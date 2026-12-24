// Sağdaki emir paneli (TradingView gibi): yön, emir tipi, seviyeler, boyut ve özet; altında açık işlemler.
// Panelle ilgilenilirken taslak grafikte gösterilir; başka zaman grafiğe hiçbir şey çizilmez.

import { useEffect, useState } from 'react';
import { getSymbol } from '../../../shared/symbols.js';
import { planOrder, type OrderForm } from '../../core/orderPlan';
import { liquidationPnl, openR, type Side, type Trade } from '../../core/trading';
import { fmtMoney, fmtPrice, fmtR } from '../../lib/format';
import { balanceOf, cancelTicket, closeTradeManual, defaultStop, lastQuote, placePanelOrder, setAutoOrder, setLots, setRiskPct, setSizing, setSlBuffer, startTicket, stopToEntry, toggleRightPanel, exitPriceNow, useStore, type OrderKind } from '../../store';
import { Icons } from '../common/icons';
import { NumberInput } from '../common/NumberInput';

const KINDS: { id: OrderKind; label: string }[] = [
  { id: 'market', label: 'Market' },
  { id: 'limit', label: 'Limit' },
  { id: 'stop', label: 'Stop' },
];
const RISKS = [0.25, 0.5, 1, 2];
const TARGETS = [1, 2, 3, 5];
const EMPTY = { entry: null, sl: null, tp: { by: 'r', v: 2 } } as const;

export function OrderPanel() {
  const session = useStore((s) => s.session)!;
  useStore((s) => s.data);
  const kind = useStore((s) => s.orderKind);
  const sizing = useStore((s) => s.sizing);
  const ticket = useStore((s) => s.ticket);
  const autoOrder = useStore((s) => s.autoOrder);
  const [side, setSide] = useState<Side>('long');
  const [form, setForm] = useState<Pick<OrderForm, 'entry' | 'sl' | 'tp'>>(EMPTY);
  const [busy, setBusy] = useState({ over: false, focus: false });

  const spec = getSymbol(session.symbol);
  // Elle yazılan fiyatlar başka paritede anlamsızdır.
  useEffect(() => setForm(EMPTY), [session.symbol]);

  const quote = lastQuote();
  const now = quote ? (side === 'long' ? quote.ask : quote.bid) : null;
  const plan =
    now == null
      ? null
      : planOrder(spec, { side, kind, ...form }, { now, autoStop: defaultStop(now), slBuffer: session.slBuffer ?? 0, sizing, lots: session.lots, riskPct: session.riskPct, balance: balanceOf(session), commissionPerLot: session.commissionPerLot });

  const active = busy.over || busy.focus;
  const { entry, sl, tp } = plan ?? {};
  useEffect(() => {
    const show = active && !ticket && entry != null && sl != null && tp != null;
    useStore.setState({ draft: show ? { side, kind, entry, sl, tp } : null });
  }, [active, ticket, side, kind, entry, sl, tp]);
  useEffect(() => () => useStore.setState({ draft: null }), []);

  const pick = (s: Side) => {
    // Seviyeler yöne bağlı: karşı yöne geçince fiyatla yazılanlar bırakılır, mesafe ve R kalır.
    if (s !== side) setForm((f) => ({ entry: null, sl: f.sl?.by === 'pip' ? f.sl : null, tp: f.tp.by === 'r' ? f.tp : EMPTY.tp }));
    setSide(s);
    if (ticket) startTicket(s);
  };
  const pickKind = (orderKind: OrderKind) => {
    useStore.setState({ orderKind, ticket: null });
    setForm((f) => ({ ...f, entry: null }));
  };
  const submit = () => {
    if (plan && !plan.error && placePanelOrder(side, kind, plan.entry, plan.sl, plan.tp)) setForm((f) => ({ ...EMPTY, tp: f.tp.by === 'r' ? f.tp : EMPTY.tp }));
  };
  const long = side === 'long';
  const name = `${long ? 'Al' : 'Sat'} ${KINDS.find((k) => k.id === kind)!.label}`;
  const one = (v: number) => Math.round(v * 10) / 10;

  return (
    <aside
      className="order-panel"
      aria-label="Emir paneli"
      onPointerEnter={() => setBusy((b) => ({ ...b, over: true }))}
      onPointerLeave={() => setBusy((b) => ({ ...b, over: false }))}
      onFocus={(e) => setBusy((b) => ({ ...b, focus: e.target instanceof HTMLInputElement }))}
      onBlur={() => setBusy((b) => ({ ...b, focus: false }))}
    >
      <header className="op-head">
        <b>{session.symbol}</b>
        <span className="muted">{spec.name}</span>
        <button className="icon-btn" title="Emir panelini kapat (Shift+T)" aria-label="Emir panelini kapat" onClick={() => toggleRightPanel('order')}>
          <Icons.close />
        </button>
      </header>

      <div className="op-scroll">
        <div className="op-sides">
          <button className={`op-side short ${long ? '' : 'on'}`} aria-pressed={!long} onClick={() => pick('short')}>
            <span>Sat</span>
            <b>{quote ? fmtPrice(quote.bid, spec) : '—'}</b>
          </button>
          <button className={`op-side long ${long ? 'on' : ''}`} aria-pressed={long} onClick={() => pick('long')}>
            <span>Al</span>
            <b>{quote ? fmtPrice(quote.ask, spec) : '—'}</b>
          </button>
          {quote && (
            <i className="op-spread" title={`Spread (${spec.pipLabel})`}>
              {((quote.ask - quote.bid) / spec.pip).toFixed(1)}
            </i>
          )}
        </div>

        <div className="op-kinds" role="group" aria-label="Emir tipi">
          {KINDS.map((k) => (
            <button key={k.id} className={kind === k.id ? 'on' : ''} aria-pressed={kind === k.id} onClick={() => pickKind(k.id)}>
              {k.label}
            </button>
          ))}
        </div>

        {plan && (
          <>
            {kind !== 'market' && (
              <label className="op-field">
                <span>Giriş fiyatı</span>
                <NumberInput value={plan.entry} min={0} onChange={(v) => setForm((f) => ({ ...f, entry: v }))} />
              </label>
            )}

            <div className="op-pair">
              <label className="op-field">
                <span>Stop loss</span>
                <NumberInput value={form.sl?.by === 'price' ? form.sl.v : plan.sl} min={0} onChange={(v) => setForm((f) => ({ ...f, sl: { by: 'price', v } }))} />
              </label>
              <label className="op-field unit" data-unit={spec.pipLabel}>
                <span>Mesafe</span>
                <NumberInput value={one(plan.stopPips)} min={0} onChange={(v) => setForm((f) => ({ ...f, sl: { by: 'pip', v } }))} />
              </label>
            </div>

            <div className="op-pair">
              <label className="op-field">
                <span>Take profit</span>
                <NumberInput value={plan.tp} min={0} onChange={(v) => setForm((f) => ({ ...f, tp: { by: 'price', v } }))} />
              </label>
              <label className="op-field unit" data-unit="R">
                <span>Oran</span>
                <NumberInput value={Math.round(plan.rr * 100) / 100} min={0} onChange={(v) => setForm((f) => ({ ...f, tp: { by: 'r', v } }))} />
              </label>
            </div>
            <div className="op-chips" role="group" aria-label="Hazır hedef oranları">
              {TARGETS.map((r) => (
                <button key={r} className={form.tp.by === 'r' && form.tp.v === r ? 'on' : ''} onClick={() => setForm((f) => ({ ...f, tp: { by: 'r', v: r } }))}>
                  {r}R
                </button>
              ))}
            </div>

            <div className="op-pair size">
              <div className="op-kinds" role="group" aria-label="Boyut">
                <button className={sizing === 'risk' ? 'on' : ''} aria-pressed={sizing === 'risk'} title="Lot, stop mesafesine göre hesaplanır" onClick={() => setSizing('risk')}>
                  Risk %
                </button>
                <button className={sizing === 'lots' ? 'on' : ''} aria-pressed={sizing === 'lots'} title="Stop değişse de lot aynı kalır" onClick={() => setSizing('lots')}>
                  Sabit lot
                </button>
              </div>
              <label className="op-field unit" data-unit={sizing === 'risk' ? '%' : 'lot'}>
                {sizing === 'risk' ? <NumberInput value={session.riskPct} min={0.01} onChange={setRiskPct} /> : <NumberInput value={session.lots} min={0.01} onChange={setLots} />}
              </label>
            </div>
            {sizing === 'risk' && (
              <div className="op-chips" role="group" aria-label="Hazır risk yüzdeleri">
                {RISKS.map((r) => (
                  <button key={r} className={session.riskPct === r ? 'on' : ''} onClick={() => setRiskPct(r)}>
                    %{r}
                  </button>
                ))}
              </div>
            )}

            <dl className="op-sum">
              <div>
                <dt>Lot</dt>
                <dd>{plan.lots ?? '—'}</dd>
              </div>
              <div>
                <dt>Risk</dt>
                <dd className="neg">{plan.lots != null ? fmtMoney(-plan.risk) : '—'}</dd>
              </div>
              <div>
                <dt>Hedef</dt>
                <dd className="pos">{plan.lots != null ? fmtMoney(plan.reward, true) : '—'}</dd>
              </div>
            </dl>

            {plan.error && (
              <p className="op-error" role="alert">
                {plan.error}
              </p>
            )}
            <button className={`op-submit ${side}`} disabled={!!plan.error} onClick={submit}>
              {name}
              <span>
                {plan.lots != null ? `${plan.lots} lot, ` : ''}
                {fmtPrice(plan.entry, spec)}
              </span>
            </button>
            <button className={`op-pick ${ticket ? 'on' : ''}`} onClick={() => (ticket ? cancelTicket() : startTicket(side))} title="Seviyeleri yazmak yerine grafikte sırayla tıkla">
              {ticket ? 'Seçimi iptal et (Esc)' : kind === 'market' ? 'SL ve TP’yi grafikte seç' : 'Giriş, SL ve TP’yi grafikte seç'}
            </button>
          </>
        )}
        {!plan && <p className="op-empty">Bu paritenin fiyatı henüz yüklenmedi.</p>}

        <details className="op-more">
          <summary>Emir ayarları</summary>
          <label className="op-check" title="Kapalıyken araç yalnızca çizim bırakır; emri araç çubuğundan sen verirsin.">
            <input type="checkbox" checked={autoOrder} onChange={(e) => setAutoOrder(e.target.checked)} />
            Long / Short aracı çizilince emir ver
          </label>
          <label className="op-field unit" data-unit={spec.pipLabel} title="Stop, seçtiğin fiyatın bu kadar ötesine konur. 0 = kapalı">
            <span>Stop tamponu</span>
            <NumberInput value={session.slBuffer ?? 0} min={0} onChange={setSlBuffer} />
          </label>
        </details>

      </div>
      <ActiveTrades />
    </aside>
  );
}

/** Fiyatın stop ile hedef arasındaki yeri; girişten bu yana gidilen kısım dolu. */
function TradeTrack({ t, px }: { t: Trade; px: number }) {
  const { sl, tp } = t;
  if (sl == null || tp == null || sl === tp) return null;
  const at = (v: number) => Math.max(0, Math.min(1, (v - sl) / (tp - sl)));
  const [entry, now] = [at(t.entry), at(px)];
  const spec = getSymbol(t.symbol);
  return (
    <div className="op-track">
      <div>
        <i className={now >= entry ? 'up' : 'down'} style={{ transform: `translateX(${Math.min(entry, now) * 100}%) scaleX(${Math.abs(now - entry)})` }} />
        <i className="at-entry" style={{ transform: `translateX(${entry * 100}%)` }} />
        <i className="at-now" style={{ transform: `translateX(${now * 100}%)` }} />
      </div>
      <small>
        <span>Stop {fmtPrice(sl, spec)}</span>
        <span>Hedef {fmtPrice(tp, spec)}</span>
      </small>
    </div>
  );
}

/** Açık işlemler ve bekleyen emirler: K/Z, R, stopu girişe çek, kapat. */
function ActiveTrades() {
  const trades = useStore((s) => s.session!.trades);
  const active = trades.filter((t) => t.status === 'open' || t.status === 'pending');
  if (!active.length) return null;
  return (
    <section className="op-trades">
      <h3>
        Açık işlemler <span>{active.length}</span>
      </h3>
      {active.map((t) => {
        const spec = getSymbol(t.symbol);
        const px = t.status === 'open' ? exitPriceNow(t) : null;
        const pnl = px != null ? liquidationPnl(spec, t, px) : null;
        return (
          <article key={t.id} className="op-trade">
            <div>
              <b>{t.symbol}</b> <span className={`side ${t.side}`}>{t.side === 'long' ? 'Long' : 'Short'}</span>
              <small>
                {t.lots} lot, {fmtPrice(t.entry, spec)}
              </small>
            </div>
            <div className="op-pnl">
              {pnl != null ? (
                <>
                  <b className={pnl >= 0 ? 'pos' : 'neg'}>{fmtMoney(pnl, true)}</b>
                  <small>{fmtR(openR(spec, t, px!))}</small>
                </>
              ) : (
                <small>{t.status === 'pending' ? `Bekleyen ${t.orderType}` : 'Fiyat yok'}</small>
              )}
            </div>
            {px != null && <TradeTrack t={t} px={px} />}
            <div className="op-acts">
              {t.status === 'open' && <button onClick={() => stopToEntry(t.id)}>Stopu girişe çek</button>}
              <button onClick={() => closeTradeManual(t.id)}>{t.status === 'open' ? 'Kapat' : 'İptal et'}</button>
            </div>
          </article>
        );
      })}
    </section>
  );
}
