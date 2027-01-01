import { useEffect, useRef, useState } from 'react';
import { useStore, type SessionSummary } from '../../store';
import { DATA_SOURCES } from '../../core/data';
import type { AccountRules } from '../../core/account';
import { fmtMoney, fmtNy, fmtR } from '../../lib/format';
import { LastSession } from './LastSession';
import { NewSession } from './NewSession';
import { SessionTable, signCls } from './SessionTable';
import { TradeRecord } from './TradeRecord';
import { Icons } from '../common/icons';
import { accountMenu, type Member } from '../../../site/account-menu';

/** Kuralları sade bir cümleyle özetler. */
export function describeRules(r: AccountRules, balance: number): string {
  const $ = (v: number) => fmtMoney(v);
  const parts: string[] = [];
  if (r.profitTargetPct != null) parts.push(`hedef ${$(balance * (1 + r.profitTargetPct / 100))} (+%${r.profitTargetPct})`);
  if (r.dailyLossPct != null) parts.push(`günlük en fazla ${$((balance * r.dailyLossPct) / 100)} kayıp (${r.resetMode === 'cet0' ? 'Avrupa gece yarısı CE(S)T 00:00' : 'NY 17:00'}'de sıfırlanır)`);
  if (r.maxLossPct != null) parts.push(`${r.drawdownType === 'trailing' ? 'zirveden' : 'başlangıçtan'} en fazla ${$((balance * r.maxLossPct) / 100)} kayıp`);
  if (r.minTradingDays) parts.push(`en az ${r.minTradingDays} işlem günü`);
  if (!parts.length) return 'Kural yok: hesap patlamaz, hedef yok (serbest kişisel hesap).';
  return `Kurallar: ${parts.join(' · ')}. Limitler equity (açık pozisyon dahil) ile her dakika denetlenir; aşılırsa tüm pozisyonlar kapanır ve hesap patlar.`;
}

/** Sitedekiyle aynı hesap menüsü. */
function AccountMenu({ user }: { user: Member }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => ref.current!.replaceChildren(accountMenu(user)), [user]);
  return <div ref={ref} />;
}

export function SessionScreen() {
  const sessions = useStore((s) => s.sessions);
  const symbols = useStore((s) => s.symbols);
  const user = useStore((s) => s.user);
  const [mode, setMode] = useState<'last' | 'new' | 'record'>(location.hash === '#kayit' ? 'record' : 'last'); // #kayit: hesap sayfasındaki bağlantı
  const setup = mode === 'new' || !sessions.length;

  const totals = overall(sessions);

  return (
    <div className="sessions-screen">
      <div className="sessions-inner">
        <header className="home-head">
          <Icons.logo />
          <b>GXREPLAY</b>
          {sessions.length > 0 && (
            <div className="segment" role="group" aria-label="Görünüm">
              <button aria-pressed={!setup && mode === 'last'} onClick={() => setMode('last')}>
                Kaldığın yer
              </button>
              <button aria-pressed={setup} onClick={() => setMode('new')}>
                Yeni oturum
              </button>
              <button aria-pressed={mode === 'record'} onClick={() => setMode('record')}>
                İşlem kaydı
              </button>
            </div>
          )}
          <div className="spacer" />
          {user && <AccountMenu user={user} />}
        </header>

        {!sessions.length && (
          <header className="first">
            <h1>İlk oturumunu kur</h1>
            <p>
              Parite ve gün seç, saatini ve hesabını belirle. Fiyat o andan sonra mum mum açılır.{user && <a href="/rehber">Nasıl kullanılır?</a>}
            </p>
          </header>
        )}
        {!setup && mode === 'record' && <TradeRecord />}
        {!setup && mode === 'last' && <LastSession s={sessions[0]} />}
        <NewSession active={setup} />

        {sessions.length > 0 && (
          <section aria-label="Oturumlar">
            <header className="st-head">
              <h2>Oturumlar</h2>
              <p>
                <span>{totals.trades} işlem</span>
                {totals.trades > 0 && (
                  <>
                    <span>
                      Kazanma <b>%{totals.winRate.toFixed(0)}</b>
                    </span>
                    <span>
                      Net <b className={signCls(totals.net)}>{fmtMoney(totals.net, true)}</b>
                    </span>
                    <span>
                      Toplam <b className={signCls(totals.r)}>{fmtR(totals.r)}</b>
                    </span>
                  </>
                )}
              </p>
            </header>
            <SessionTable rows={sessions} />
          </section>
        )}

        <details className="card home-data">
          <summary>Veri durumu</summary>
          <p className="hint">
            1 dakikalık veriden New York saatine göre üst zaman dilimleri oluşturulur. Yıl sütunları, normal işlem saatleri içinde verinin olmadığı süreyi gösterir (tatiller dahil). Eksik
            dakikalar uydurulmaz. Veri Dukascopy 1m bid + ask akışıdır (gerçek spread).
          </p>
          <table className="data-status">
            <thead>
              <tr>
                <th>Sembol</th>
                <th>Kaynak</th>
                <th>Aralık (NY)</th>
                <th>1m mum</th>
                <th>Spread</th>
                {years(symbols).map((y) => (
                  <th key={y}>{y}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {symbols.flatMap((s) => {
                const rows = DATA_SOURCES.filter((d) => s.sources?.[d.id]);
                if (!rows.length)
                  return [
                    <tr key={s.id}>
                      <td>
                        <b>{s.id}</b>
                      </td>
                      <td colSpan={4 + years(symbols).length} className="neg">
                        İndirilmemiş
                      </td>
                    </tr>,
                  ];
                return rows.map((d, i) => {
                  const m = s.sources[d.id]!;
                  return (
                    <tr key={s.id + d.id}>
                      <td>{i === 0 && <b>{s.id}</b>}</td>
                      <td className={i === 0 ? '' : 'muted'}>{d.label}</td>
                      <td>
                        {fmtNy(m.from, false)} → {fmtNy(m.to, false)}
                      </td>
                      <td>{m.count.toLocaleString('tr-TR')}</td>
                      <td className="muted">{m.spread ? `${m.spread.median}` : '—'}</td>
                      {years(symbols).map((y) => {
                        const h = m.missingHoursByYear?.[y] ?? 0;
                        return (
                          <td key={y} className={h > 400 ? 'neg' : h > 150 ? 'warn' : 'muted'} title="Veri olmayan saat (tatiller dahil)">
                            {Math.round(h)} s
                          </td>
                        );
                      })}
                    </tr>
                  );
                });
              })}
            </tbody>
          </table>
        </details>
      </div>
    </div>
  );
}

function years(symbols: ReturnType<typeof useStore.getState>['symbols']): string[] {
  const set = new Set<string>();
  for (const s of symbols) for (const m of Object.values(s.sources ?? {})) for (const y of Object.keys(m?.missingHoursByYear ?? {})) set.add(y);
  return [...set].sort();
}

/** Tüm oturumların toplamı (kapanmış işlemler). */
function overall(all: SessionSummary[]) {
  let trades = 0;
  let wins = 0;
  let net = 0;
  let r = 0;
  for (const { stats: st } of all) {
    trades += st.trades;
    wins += st.wins;
    net += st.net;
    r += st.totalR;
  }
  return { trades, winRate: trades ? (wins / trades) * 100 : 0, net, r };
}
