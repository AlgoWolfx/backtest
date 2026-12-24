// Yeni oturumdaki ayrıntı sayfası: bakiye, komisyon, kural alanları ve dolar karşılıklarıyla kural özeti.
// Hesap türü, hazır planlar ve tutarsız kural uyarıları seçeneklerin kendisindedir (NewSession).

import { useEffect, useState } from 'react';
import { ACCOUNT_PRESETS, groupOf, ruleAmounts, type AccountGroup, type AccountRules } from '../../core/account';
import { fmtMoney } from '../../lib/format';

export const SIZES = [5_000, 10_000, 25_000, 50_000, 100_000, 200_000];
export const sizeLabel = (v: number) => `${v / 1000}K`;

/** Boş bırakılabilen yüzde alanı (boş = kural yok). */
function PctField({ label, hint, value, onChange }: { label: string; hint?: string; value: number | null; onChange: (v: number | null) => void }) {
  const [text, setText] = useState(value == null ? '' : String(value));
  useEffect(() => setText(value == null ? '' : String(value)), [value]);
  return (
    <label className="acct-field" title={hint}>
      <span>{label}</span>
      <div className="acct-unit">
        <input
          value={text}
          placeholder="yok"
          inputMode="decimal"
          onChange={(e) => setText(e.target.value)}
          onBlur={() => {
            const t = text.trim().replace(',', '.');
            const v = t === '' ? null : Number(t);
            if (v === null || (Number.isFinite(v) && v > 0 && v < 100)) onChange(v);
            else setText(value == null ? '' : String(value));
          }}
          onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()}
        />
        <i>%</i>
      </div>
    </label>
  );
}

export const groupFor = (presetId: string, rules: AccountRules): AccountGroup =>
  presetId === 'custom' ? groupOf(rules) : (ACCOUNT_PRESETS.find((p) => p.id === presetId)?.group ?? groupOf(rules));

export function AccountRulesForm({
  rules,
  balance,
  commission,
  onRules,
  onBalance,
  onCommission,
}: {
  rules: AccountRules;
  balance: number;
  commission: number;
  onRules: (patch: Partial<AccountRules>) => void;
  onBalance: (v: number) => void;
  onCommission: (v: number) => void;
}) {
  const a = ruleAmounts(rules, balance);
  const personal = rules.type === 'personal';

  return (
    <div className="acct">
      <div className="acct-body">
        <div className="acct-col">
          <label className="acct-field">
            <span>Başlangıç bakiyesi</span>
            <div className="acct-unit">
              <i>$</i>
              <input type="number" value={balance} min={100} step={1000} onChange={(e) => onBalance(Number(e.target.value))} />
            </div>
          </label>
          <label className="acct-field" title="Her işlem için gidiş-dönüş komisyon (ECN tarzı). Spread ayrıca veriden gelir.">
            <span>Komisyon (gidiş-dönüş / lot)</span>
            <div className="acct-unit">
              <i>$</i>
              <input type="number" min={0} step={0.5} value={commission} onChange={(e) => onCommission(Math.max(0, Number(e.target.value) || 0))} />
            </div>
          </label>
        </div>

        {!personal && (
          <div className="acct-col">
            <h4>Hedef ve limitler</h4>
            <PctField label="Kâr hedefi" hint="Kapanmış bakiye bu seviyeye ulaşınca (açık işlem yokken) değerlendirme geçilir." value={rules.profitTargetPct} onChange={(v) => onRules({ profitTargetPct: v })} />
            <PctField label="Günlük kayıp limiti" hint="Günün başındaki bakiyeye göre; equity bu tabana değerse hesap patlar." value={rules.dailyLossPct} onChange={(v) => onRules({ dailyLossPct: v })} />
            <PctField label="Maks. kayıp (hesap patlama)" hint="Statik: başlangıçtan. Trailing: kapanmış bakiye zirvesinden." value={rules.maxLossPct} onChange={(v) => onRules({ maxLossPct: v })} />
            <label className="acct-field">
              <span>Düşüş türü</span>
              <select value={rules.drawdownType} onChange={(e) => onRules({ drawdownType: e.target.value as AccountRules['drawdownType'] })}>
                <option value="static">Statik (başlangıçtan)</option>
                <option value="trailing">Trailing (zirveden)</option>
              </select>
            </label>
          </div>
        )}

        {!personal && (
          <div className="acct-col">
            <h4>İşlem günü</h4>
            <label className="acct-field" title="Kâr hedefi için gereken en az işlem günü sayısı (işlem açılan gün).">
              <span>Min. işlem günü</span>
              <input type="number" min={0} value={rules.minTradingDays} onChange={(e) => onRules({ minTradingDays: Math.max(0, Math.floor(Number(e.target.value)) || 0) })} />
            </label>
            <label className="acct-field">
              <span>Günlük sıfırlama</span>
              <select value={rules.resetMode ?? 'ny17'} onChange={(e) => onRules({ resetMode: e.target.value as AccountRules['resetMode'] })}>
                <option value="ny17">NY 17:00 (forex günü)</option>
                <option value="cet0">Avrupa gece yarısı (CE(S)T 00:00)</option>
              </select>
            </label>
          </div>
        )}
      </div>

      {!personal && (
        <div className="acct-summary">
          <h4>{fmtMoney(balance)} hesapta kurallar</h4>
          <dl>
            {a.target != null && (
              <>
                <dt>Hedef bakiye</dt>
                <dd className="pos">
                  {fmtMoney(a.target)} <small>(+{fmtMoney(a.targetGain!)})</small>
                </dd>
              </>
            )}
            {a.dailyLoss != null && (
              <>
                <dt>Günlük kayıp limiti</dt>
                <dd className="neg">
                  {fmtMoney(a.dailyLoss)} <small>({rules.resetMode === 'cet0' ? 'CE(S)T 00:00' : 'NY 17:00'}'de sıfırlanır)</small>
                </dd>
              </>
            )}
            {a.maxLoss != null && (
              <>
                <dt>Hesap patlama tabanı</dt>
                <dd className="neg">
                  {fmtMoney(a.floor!)} <small>({rules.drawdownType === 'trailing' ? `zirveden −${fmtMoney(a.maxLoss)}, en çok başlangıç seviyesine kadar yükselir` : `başlangıçtan −${fmtMoney(a.maxLoss)}`})</small>
                </dd>
              </>
            )}
            {rules.minTradingDays > 0 && (
              <>
                <dt>Min. işlem günü</dt>
                <dd>{rules.minTradingDays} gün</dd>
              </>
            )}
          </dl>
          <p className="hint">Limitler equity (açık pozisyon dahil) ile her dakika denetlenir; aşılırsa tüm pozisyonlar kapanır ve hesap patlar.</p>
        </div>
      )}

      <p className="hint">Hazır ayarlar genel örnektir, belirli bir firmanın kuralı değildir; firmanın güncel kurallarına göre alanları düzenle. Simüle edilmeyenler: slippage, swap / gece taşıma maliyeti, margin kontrolü ve stop-out.</p>
    </div>
  );
}
