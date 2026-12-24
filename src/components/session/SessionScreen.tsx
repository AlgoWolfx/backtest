import { useState } from 'react';
import { createSession, useStore } from '../../store';
import { DATA_SOURCES } from '../../core/data';
import { ACCOUNT_GROUPS, ACCOUNT_PRESETS, validateRules, type AccountRules } from '../../core/account';
import { AccountSetup, groupFor, SIZES, sizeLabel } from './AccountSetup';
import { fmtMoney, fmtNy, fmtR } from '../../lib/format';
import { LastSession } from './LastSession';
import { SessionTable, signCls, summaryStats } from './SessionTable';
import type { PerfStats } from '../../core/stats';
import { fromNyInputs } from '../replay/JumpDialog';
import { randomTradingDay } from '../../lib/randomDay';
import { Icons } from '../common/icons';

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

export function SessionScreen() {
  const sessions = useStore((s) => s.sessions);
  const symbols = useStore((s) => s.symbols);
  const loading = useStore((s) => s.loading);
  const user = useStore((s) => s.user);
  const available = symbols.filter((s) => s.available);
  const [form, setForm] = useState({ name: '', symbol: 'EURUSD', date: '2025-01-06', time: '02:00', balance: 100000, commission: 0 });
  const [busy, setBusy] = useState(false);
  const [preset, setPreset] = useState('personal');
  const [rules, setRules] = useState<AccountRules>(ACCOUNT_PRESETS[0].rules);
  const pickPreset = (id: string) => {
    setPreset(id);
    const p = ACCOUNT_PRESETS.find((x) => x.id === id);
    if (p) setRules(p.rules);
  };
  const setRule = (patch: Partial<AccountRules>) => {
    setRules((r) => ({ ...r, ...patch }));
    setPreset('custom');
  };

  const check = validateRules(rules, form.balance);
  const invalid = check.errors.length > 0;
  const group = groupFor(preset, rules);
  const range = symbols.find((s) => s.id === form.symbol)?.sources?.dukascopy;
  const randomDate = () => {
    const date = range && randomTradingDay(range.from, range.to, form.time);
    if (date) setForm({ ...form, date });
  };

  const create = async () => {
    const startTime = fromNyInputs(form.date, form.time);
    if (startTime == null || invalid) return;
    setBusy(true);
    try {
      await createSession({ name: form.name || `${form.symbol} ${form.date}`, symbol: form.symbol, startTime, balance: form.balance, source: 'dukascopy', rules, commissionPerLot: form.commission });
    } finally {
      setBusy(false);
    }
  };

  const rows = sessions.map((s) => ({ s, st: summaryStats(s) }));
  const totals = overall(rows.map((r) => r.st));

  return (
    <div className="sessions-screen">
      <div className="sessions-inner">
        <header className="home-head">
          <Icons.logo />
          <b>GXREPLAY</b>
          <div className="spacer" />
          {user && (
            <a href="/hesap" title={user.email}>
              Hesabım
            </a>
          )}
        </header>

        <div className={`desk ${sessions.length ? '' : 'first'}`}>
          {sessions.length > 0 && <LastSession s={sessions[0]} />}
          <section className="new">
            <h2>{sessions.length ? 'Yeni oturum' : 'İlk oturumunu aç'}</h2>
            <label className="acct-field">
              <span>Parite</span>
              <select value={form.symbol} onChange={(e) => setForm({ ...form, symbol: e.target.value })}>
                {available.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.id}, {s.name}
                  </option>
                ))}
              </select>
            </label>
            <div className="new-start">
              <label className="acct-field">
                <span>Başlangıç günü</span>
                <input type="date" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} />
              </label>
              <label className="acct-field">
                <span>Saat (NY)</span>
                <input type="time" value={form.time} onChange={(e) => setForm({ ...form, time: e.target.value })} />
              </label>
              <button type="button" className="btn" disabled={!range} title="Verinin olduğu rastgele bir hafta içi gün seç (saat aynı kalır)" onClick={randomDate}>
                Rastgele
              </button>
            </div>
            <div className="new-group" role="group" aria-label="Hesap türü">
              {ACCOUNT_GROUPS.map((g) => (
                <button key={g.id} aria-pressed={g.id === group} title={g.desc} onClick={() => pickPreset(ACCOUNT_PRESETS.find((p) => p.group === g.id)!.id)}>
                  {g.label}
                </button>
              ))}
            </div>
            <div className="new-sizes" role="group" aria-label="Hesap büyüklüğü">
              {SIZES.map((v) => (
                <button key={v} aria-pressed={form.balance === v} onClick={() => setForm({ ...form, balance: v })}>
                  ${sizeLabel(v)}
                </button>
              ))}
            </div>
            <details>
              <summary>Ad, kurallar ve komisyon</summary>
              <label className="acct-field">
                <span>Oturum adı</span>
                <input value={form.name} placeholder={`${form.symbol} ${form.date}`} onChange={(e) => setForm({ ...form, name: e.target.value })} />
              </label>
              <AccountSetup
                rules={rules}
                presetId={preset}
                balance={form.balance}
                commission={form.commission}
                onPreset={pickPreset}
                onRules={setRule}
                onBalance={(balance) => setForm({ ...form, balance })}
                onCommission={(commission) => setForm({ ...form, commission })}
              />
            </details>
            {check.errors.map((m) => (
              <p key={m} className="hint neg" role="alert">
                {m}
              </p>
            ))}
            {check.warnings.map((m) => (
              <p key={m} className="hint warn">
                {m}
              </p>
            ))}
            {!available.length && <p className="hint neg">Veri bulunamadı. Terminalde "npm run data" çalıştırın.</p>}
            <button className="btn primary" disabled={busy || !available.length || invalid} onClick={create}>
              {busy ? (loading ? `Yükleniyor %${Math.round(loading.progress * 100)}` : 'Hazırlanıyor…') : 'Oturumu başlat'}
            </button>
          </section>
        </div>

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
            <SessionTable rows={rows} />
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
function overall(all: PerfStats[]) {
  let trades = 0;
  let wins = 0;
  let net = 0;
  let r = 0;
  for (const st of all) {
    trades += st.trades;
    wins += st.wins;
    net += st.net;
    r += st.totalR;
  }
  return { trades, winRate: trades ? (wins / trades) * 100 : 0, net, r };
}
