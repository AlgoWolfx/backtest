import { ruleAmounts, type AccountRules } from '../../core/account';
import { fmtMoney } from '../../lib/format';

const usd = (v: number) => fmtMoney(v).replace(/\.00$/, '');

/** Hesabın alanı: solda patlama tabanı, ortada başlangıç, sağda hedef; aralıklar dolarla orantılı. */
export function RuleBar({ rules, balance }: { rules: AccountRules; balance: number }) {
  const a = ruleAmounts(rules, balance);
  const loss = a.maxLoss ?? a.dailyLoss;
  if (loss == null) return null;
  return (
    <div className="rulebar">
      <div className="rulebar-track">
        <i className="loss" style={{ flexGrow: loss }}>
          {a.dailyLoss != null && a.dailyLoss < loss && <i style={{ right: `${(a.dailyLoss / loss) * 100}%` }} />}
        </i>
        {a.targetGain != null && <i className="gain" style={{ flexGrow: a.targetGain }} />}
      </div>
      <dl>
        <div>
          <dt>{a.floor != null ? 'Patlama' : 'Günlük taban'}</dt>
          <dd className="neg">{usd(a.floor ?? balance - loss)}</dd>
        </div>
        {a.dailyLoss != null && a.dailyLoss < loss && (
          <div>
            <dt>Günlük kayıp</dt>
            <dd>{usd(a.dailyLoss)}</dd>
          </div>
        )}
        <div>
          <dt>{a.target != null ? 'Hedef' : 'Başlangıç'}</dt>
          <dd className={a.target != null ? 'pos' : ''}>{usd(a.target ?? balance)}</dd>
        </div>
      </dl>
    </div>
  );
}
