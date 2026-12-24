// Yeni oturum masası: üstte pariteler, solda seçilen güne kadarki günlük grafik, sağda oturum seçenekleri.
// Grafik ve fiyatlar yalnızca başlangıçtan önce kapanmış günleri gösterir; sonrası görünmez.

import { useEffect, useMemo, useRef, useState } from 'react';
import { tradingDay } from '../../../shared/nytime.js';
import { ACCOUNT_GROUPS, ACCOUNT_PRESETS, validateRules, type AccountRules } from '../../core/account';
import { closedDays, type Day } from '../../core/preview';
import { TIMEFRAMES, type TF } from '../../core/timeframes';
import type { SymbolInfo } from '../../core/data';
import { fmtDay, fmtMoney } from '../../lib/format';
import { randomTradingDay } from '../../lib/randomDay';
import { createSession, useStore } from '../../store';
import { Icons } from '../common/icons';
import { fromNyInputs } from '../replay/JumpDialog';
import { AccountRulesForm, groupFor, SIZES, sizeLabel } from './AccountSetup';
import { RuleBar } from './RuleBar';
import { SetupChart } from './SetupChart';

const START_TFS = TIMEFRAMES.filter((t) => t.seconds <= 4 * 3600);
const RISKS = [0.25, 0.5, 1, 2];
const isoDay = (day: number) => new Date(day * 86400_000).toISOString().slice(0, 10);

/** Tüm paritelerin günlük mumları; ekran ilk kez açılınca bir defa indirilir. */
function useDaily(symbols: SymbolInfo[], active: boolean) {
  const [daily, setDaily] = useState<Record<string, Day[] | null>>({});
  const asked = useRef(false);
  useEffect(() => {
    if (!active || asked.current || !symbols.length) return;
    asked.current = true;
    for (const s of symbols)
      fetch(`/api/daily/${s.id}?v=${encodeURIComponent(s.meta?.builtAt ?? '')}`)
        .then((r) => (r.ok ? r.json() : null))
        .catch(() => null)
        .then((d: Day[] | null) => setDaily((all) => ({ ...all, [s.id]: d })));
  }, [symbols, active]);
  return daily;
}

export function NewSession({ active }: { active: boolean }) {
  const all = useStore((s) => s.symbols);
  const symbols = useMemo(() => all.filter((s) => s.available), [all]);
  const loading = useStore((s) => s.loading);
  const zones = useStore((s) => s.sessionSettings.sessions);
  const daily = useDaily(symbols, active);
  const [form, setForm] = useState({ name: '', symbol: 'EURUSD', date: '2025-01-06', time: '09:30', tf: '15m' as TF, balance: 100_000, risk: 1, commission: 0 });
  const [preset, setPreset] = useState('personal');
  const [rules, setRules] = useState<AccountRules>(ACCOUNT_PRESETS[0].rules);
  const [page, setPage] = useState<'main' | 'rules' | null>(null); // null = ilk açılış (kayma animasyonu yok)
  const [busy, setBusy] = useState(false);
  const rulesRow = useRef<HTMLButtonElement>(null);
  const backRow = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (page) (page === 'rules' ? backRow : rulesRow).current?.focus({ preventScroll: true });
  }, [page]);

  const put = (patch: Partial<typeof form>) => setForm((f) => ({ ...f, ...patch }));
  const pickPreset = (id: string) => {
    setPreset(id);
    setRules(ACCOUNT_PRESETS.find((x) => x.id === id)!.rules);
  };
  const setRule = (patch: Partial<AccountRules>) => {
    setRules((r) => ({ ...r, ...patch }));
    setPreset('custom');
  };

  const symbol = symbols.find((s) => s.id === form.symbol);
  const range = symbol?.sources.dukascopy;
  const startTime = fromNyInputs(form.date, form.time);
  const days = daily[form.symbol];
  const check = validateRules(rules, form.balance);
  const errors = [...check.errors];
  if (startTime == null) errors.push('Başlangıç günü ve saatini seç.');
  else if (range && (startTime < range.from || startTime >= range.to)) errors.push(`${form.symbol} verisi ${fmtDay(tradingDay(range.from))} ile ${fmtDay(tradingDay(range.to))} arasında. Bu aralıktan bir gün seç.`);
  const closed = startTime != null && days && !errors.length && !days.some((d) => d[0] === tradingDay(startTime));
  const group = groupFor(preset, rules);
  const presets = ACCOUNT_PRESETS.filter((p) => p.group === group);
  const starts = zones.filter((z, i) => z.show && zones.findIndex((x) => x.show && x.start === z.start) === i);

  const random = () => {
    const date = range && randomTradingDay(range.from, range.to, form.time);
    if (date) put({ date });
  };
  const create = async () => {
    if (startTime == null || errors.length) return;
    setBusy(true);
    try {
      await createSession({ name: form.name.trim() || `${form.symbol} ${form.date}`, symbol: form.symbol, startTime, balance: form.balance, source: 'dukascopy', rules, commissionPerLot: form.commission, tf: form.tf, riskPct: form.risk });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="setup" hidden={!active}>
      <div className="markets" role="radiogroup" aria-label="Parite">
        {symbols.map((s) => {
          const seen = daily[s.id] && startTime != null ? closedDays(daily[s.id]!, startTime).slice(-2) : [];
          const [before, last] = seen;
          const change = last ? ((last[4] - before[4]) / before[4]) * 100 : 0;
          return (
            <button key={s.id} role="radio" aria-checked={s.id === form.symbol} onClick={() => put({ symbol: s.id })}>
              <b>{s.id}</b>
              <span>{s.name}</span>
              <span className="market-px">{last ? (last[4] / s.meta!.scale).toFixed(s.digits) : ' '}</span>
              {last && <span className={change >= 0 ? 'pos' : 'neg'}>{`${change >= 0 ? '+' : ''}${change.toFixed(2)}%`}</span>}
            </button>
          );
        })}
      </div>

      <div className="desk">
        <SetupChart
          symbol={symbol}
          days={days}
          startTime={startTime}
          date={form.date}
          range={range && [isoDay(tradingDay(range.from)), isoDay(tradingDay(range.to))]}
          onDate={(date) => put({ date })}
          onRandom={random}
        />

        <section className="ticket" aria-label="Oturum seçenekleri">
          {page !== 'rules' ? (
            <div key="main" className={`ticket-page ${page ? 'back' : ''}`}>
              <Choice label="Başlangıç saati" note="New York">
                <div className="opts zones">
                  {starts.map((z) => (
                    <button key={z.id} aria-pressed={form.time === z.start} onClick={() => put({ time: z.start })}>
                      <span>{z.name}</span>
                      <b>{z.start}</b>
                    </button>
                  ))}
                  <label className={starts.some((z) => z.start === form.time) ? '' : 'on'}>
                    <span>Başka saat</span>
                    <input type="time" value={form.time} onChange={(e) => put({ time: e.target.value })} aria-label="Başlangıç saati, New York" />
                  </label>
                </div>
              </Choice>

              <Choice label="Zaman dilimi">
                <div className="opts tfs">
                  {START_TFS.map((t) => (
                    <button key={t.id} aria-pressed={form.tf === t.id} onClick={() => put({ tf: t.id })}>
                      {t.label}
                    </button>
                  ))}
                </div>
              </Choice>

              <Choice label="Hesap" note={fmtMoney(form.balance)}>
                <div className="segment">
                  {ACCOUNT_GROUPS.map((g) => (
                    <button key={g.id} aria-pressed={g.id === group} title={g.desc} onClick={() => g.id !== group && pickPreset(ACCOUNT_PRESETS.find((p) => p.group === g.id)!.id)}>
                      {g.label}
                    </button>
                  ))}
                </div>
                <div className="opts sizes">
                  {SIZES.map((v) => (
                    <button key={v} aria-pressed={form.balance === v} onClick={() => put({ balance: v })}>
                      ${sizeLabel(v)}
                    </button>
                  ))}
                </div>
                {group !== 'personal' && (
                  <>
                    <table className="plans">
                      <thead>
                        <tr>
                          <th>Plan</th>
                          <th>Hedef</th>
                          <th>Günlük</th>
                          <th>Maks.</th>
                        </tr>
                      </thead>
                      <tbody>
                        {presets.map((p) => (
                          <Plan key={p.id} label={p.label.replace(' · ', ', ')} title={p.desc} rules={p.rules} on={preset === p.id} onPick={() => pickPreset(p.id)} />
                        ))}
                        {preset === 'custom' && <Plan label="Kendi kuralların" rules={rules} on onPick={() => {}} />}
                      </tbody>
                    </table>
                    <RuleBar rules={rules} balance={form.balance} />
                  </>
                )}
              </Choice>

              <Choice label="İşlem başına risk" note={fmtMoney((form.balance * form.risk) / 100)}>
                <div className="opts risks">
                  {RISKS.map((r) => (
                    <button key={r} aria-pressed={form.risk === r} onClick={() => put({ risk: r })}>
                      %{r}
                    </button>
                  ))}
                </div>
              </Choice>

              <button ref={rulesRow} className="ticket-row" onClick={() => setPage('rules')}>
                Ad, bakiye, komisyon{group !== 'personal' && ' ve kurallar'}
                <span>{form.commission ? `${fmtMoney(form.commission)} / lot` : 'Komisyon yok'}</span>
                <Icons.back />
              </button>
            </div>
          ) : (
            <div key="rules" className="ticket-page">
              <button ref={backRow} className="ticket-back" onClick={() => setPage('main')}>
                <Icons.back /> Seçenekler
              </button>
              <label className="acct-field">
                <span>Oturum adı</span>
                <input value={form.name} maxLength={80} placeholder={`${form.symbol} ${form.date}`} onChange={(e) => put({ name: e.target.value })} />
              </label>
              <AccountRulesForm rules={rules} balance={form.balance} commission={form.commission} onRules={setRule} onBalance={(balance) => put({ balance })} onCommission={(commission) => put({ commission })} />
            </div>
          )}

          <footer>
            {errors.map((m) => (
              <p key={m} className="hint neg" role="alert">
                {m}
              </p>
            ))}
            {check.warnings.map((m) => (
              <p key={m} className="hint warn">
                {m}
              </p>
            ))}
            {closed && <p className="hint">Bu tarihte piyasa kapalı, replay ilk açılışa kadar boş ilerler.</p>}
            {!symbols.length && <p className="hint neg">Veri bulunamadı. Terminalde "npm run data" çalıştırın.</p>}
            <button className="btn primary" disabled={busy || !symbols.length || errors.length > 0} onClick={create}>
              {busy ? (loading ? `Yükleniyor %${Math.round(loading.progress * 100)}` : 'Hazırlanıyor…') : 'Oturumu başlat'}
            </button>
          </footer>
        </section>
      </div>
    </div>
  );
}

function Choice({ label, note, children }: { label: string; note?: string; children: React.ReactNode }) {
  return (
    <div className="choice" role="group" aria-label={label}>
      <h3>
        {label} {note && <span>{note}</span>}
      </h3>
      {children}
    </div>
  );
}

const pct = (v: number | null) => (v == null ? 'yok' : `%${v}`);

function Plan({ label, title, rules, on, onPick }: { label: string; title?: string; rules: AccountRules; on: boolean; onPick: () => void }) {
  return (
    <tr className={on ? 'on' : ''} title={title} onClick={onPick}>
      <td>
        <button aria-pressed={on}>{label}</button>
      </td>
      <td>{pct(rules.profitTargetPct)}</td>
      <td>{pct(rules.dailyLossPct)}</td>
      <td>{pct(rules.maxLossPct)}</td>
    </tr>
  );
}
