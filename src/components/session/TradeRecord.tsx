import { useEffect, useMemo, useState } from 'react';
import { mistakeBreakdown, realBreakdown, realLabel, reviewSummary } from '../../core/review';
import { breakdown, closedTrades, computeStats, sessionOf, SESSIONS } from '../../core/stats';
import { entryTime } from '../../core/trading';
import { fmtMoney, fmtNy, fmtR } from '../../lib/format';
import { downloadTrades, mistakeText, sideLabel, type TradeLog } from '../../lib/tradesXlsx';
import { openSession, useStore } from '../../store';
import { BreakdownTable, Tile } from '../performance/PerformancePage';
import { signCls } from './SessionTable';

const MAX_ROWS = 100;

/** Hesaptaki bütün oturumların kapanmış işlemleri: sonuçlar, hatalar, notlar ve Excel çıktısı. */
export function TradeRecord() {
  const sessions = useStore((s) => s.sessions);
  const [logs, setLogs] = useState<TradeLog[] | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let on = true;
    fetch('/api/trades')
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((v) => on && (setLogs(v), setFailed(false)), () => on && setFailed(true));
    return () => {
      on = false;
    };
  }, [sessions]);
  const trades = useMemo(() => logs?.flatMap((l) => l.trades) ?? [], [logs]);
  const rows = useMemo(() => logs?.flatMap((l) => closedTrades(l.trades).reverse().map((t) => ({ l, t }))) ?? [], [logs]);

  if (failed) return <div className="card empty">İşlem kaydı alınamadı. Bağlantını kontrol edip sayfayı yenile.</div>;
  if (!logs) return <div className="card empty">İşlem kaydı yükleniyor…</div>;
  if (!trades.length) return <div className="card empty">Henüz kapanmış işlem yok. Bir oturumda işlem kapattıkça sonucu, hataların ve notların burada birikir.</div>;

  const st = computeStats(trades, 1);
  const rs = reviewSummary(trades);
  const real = realBreakdown(trades);
  const mistakes = mistakeBreakdown(trades);
  const kept = real.find((r) => r.key.startsWith('Evet'));
  const open = async (id: string) => {
    await openSession(id);
    if (useStore.getState().session?.id === id) useStore.setState({ perfOpen: true });
  };

  return (
    <section className="record" aria-label="İşlem kaydı">
      <header className="st-head">
        <h2>İşlem kaydı</h2>
        <button className="btn primary" onClick={() => downloadTrades('gxreplay', logs)}>
          Excel indir
        </button>
      </header>
      <div className="tiles">
        <Tile label="Net kâr / zarar" value={fmtMoney(st.net, true)} sub={`${logs.length} oturum`} tone={st.net >= 0 ? 'pos' : 'neg'} />
        <Tile label="İşlem" value={String(st.trades)} sub={`${st.wins} W · ${st.losses} L · ${st.bes} BE`} />
        <Tile label="Kazanma oranı" value={`%${st.winRate.toFixed(1)}`} />
        <Tile label="Toplam R" value={fmtR(st.totalR)} sub={`ortalama ${fmtR(st.avgR)} / işlem`} tone={st.totalR >= 0 ? 'pos' : 'neg'} />
        <Tile label="Gerçekte tutacakların" value={kept ? fmtR(kept.totalR) : '—'} sub={kept ? `${kept.trades} işlem, %${kept.winRate.toFixed(0)} kazanma` : 'henüz cevap yok'} tone={kept && (kept.totalR >= 0 ? 'pos' : 'neg')} />
        <Tile label="Değerlendirilen" value={`${rs.reviewed} / ${rs.closed}`} sub={rs.avgRating != null ? `ortalama kalite ${rs.avgRating.toFixed(1)} / 5` : undefined} />
      </div>
      <div className="breakdowns">
        {real.length > 0 && <BreakdownTable title="Gerçekte tutar mıydın?" rows={real} />}
        {mistakes.length > 0 && <BreakdownTable title="Hatalar" rows={mistakes} />}
        <BreakdownTable title="Parite" rows={breakdown(trades, (t) => t.symbol)} />
        <BreakdownTable title="Giriş seansı (NY saati)" rows={breakdown(trades, (t) => sessionOf(entryTime(t)), SESSIONS)} />
      </div>
      <div className="st-wrap">
        <table className="st">
          <thead>
            <tr>
              {['Oturum', 'Parite', 'Giriş (NY)', 'Net K/Z', 'R', 'Gerçekte', 'Hatalar', 'Ders'].map((h, i) => (
                <th key={h} className={i === 0 ? 'st-name' : i > 4 ? 'rec-text' : undefined}>
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.slice(0, MAX_ROWS).map(({ l, t }) => (
              <tr key={l.id + t.id} onClick={() => open(l.id)}>
                <td className="st-name">
                  <button title={`${l.name}: performans ve günlüğü aç`}>{l.name}</button>
                </td>
                <td>
                  {t.symbol} <span className={t.side === 'long' ? 'pos' : 'neg'}>{sideLabel(t)}</span>
                </td>
                <td>{fmtNy(entryTime(t))}</td>
                <td className={signCls(t.pnl ?? 0)}>
                  <b>{fmtMoney(t.pnl ?? 0, true)}</b>
                </td>
                <td className={signCls(t.r ?? 0)}>{fmtR(t.r)}</td>
                <td className="rec-text">{realLabel(t) ?? '—'}</td>
                <td className="rec-text" title={mistakeText(t)}>
                  {mistakeText(t) || '—'}
                </td>
                <td className="rec-text" title={t.review?.lesson}>
                  {t.review?.lesson || '—'}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {rows.length > MAX_ROWS && (
        <p className="hint">
          Son {MAX_ROWS} işlem gösteriliyor. Excel dosyasında {rows.length} işlemin hepsi var.
        </p>
      )}
    </section>
  );
}
