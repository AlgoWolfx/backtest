// İşlem kapanınca açılan değerlendirme penceresi: gerçekte tutar mıydım, neden girdim, hatalarım, ders, kalite puanı.
// Taşınabilir ve küçültülebilir; "Atla" ile kapatılırsa Performans > işlem günlüğünden sonradan doldurulabilir.

import { useEffect, useState } from 'react';
import { getSymbol } from '../../../shared/symbols.js';
import { MISTAKE_GROUPS, NO_MISTAKE, ownTags, REAL_ANSWERS } from '../../core/review';
import type { Trade } from '../../core/trading';
import { fmtMoney, fmtNy, fmtPrice, fmtR, reasonLabel } from '../../lib/format';
import { saveReview, skipReview, useStore } from '../../store';
import { useWindow } from '../../lib/useWindow';
import { Icons } from '../common/icons';

export function TradeReviewModal() {
  const id = useStore((s) => s.reviewQueue[0]);
  const waiting = useStore((s) => Math.max(0, s.reviewQueue.length - 1));
  const trade = useStore((s) => (id ? s.session?.trades.find((t) => t.id === id) : undefined));
  // İşlem artık yoksa (oturum değişti) sıradan düşür.
  useEffect(() => {
    if (id && !trade) skipReview(id);
  }, [id, trade]);
  if (!id || !trade) return null;
  return <ReviewForm key={id} trade={trade} waiting={waiting} />;
}

function ReviewForm({ trade: t, waiting }: { trade: Trade; waiting: number }) {
  const win = useWindow('review');
  const prev = t.review;
  const own = useStore((s) => s.session?.trades);
  const [real, setReal] = useState(prev?.real);
  const [realNote, setRealNote] = useState(prev?.realNote ?? '');
  const [newTag, setNewTag] = useState('');
  const [reason, setReason] = useState(prev?.reason ?? '');
  const [mistakes, setMistakes] = useState<string[]>(prev?.mistakes ?? []);
  const [mistakeText, setMistakeText] = useState(prev?.mistakeText ?? '');
  const [lesson, setLesson] = useState(prev?.lesson ?? '');
  const [rating, setRating] = useState<number | undefined>(prev?.rating);
  const spec = getSymbol(t.symbol);
  const ownList = [...new Set([...ownTags(own ?? []), ...mistakes.filter((m) => m !== NO_MISTAKE && !MISTAKE_GROUPS.some((g) => g.tags.includes(m)))])];
  const tags = [...new Set(newTag.trim() ? [...mistakes.filter((m) => m !== NO_MISTAKE), newTag.trim()] : mistakes)];
  const empty = !real && !reason.trim() && !tags.length && !mistakeText.trim() && !lesson.trim() && !rating;

  const save = () => saveReview(t.id, { real, realNote: real && real !== 'yes' ? realNote.trim() : '', reason: reason.trim(), mistakes: tags, mistakeText: mistakeText.trim(), lesson: lesson.trim(), rating });
  const skip = () => skipReview(t.id);
  const toggle = (tag: string) =>
    setMistakes((m) => {
      if (m.includes(tag)) return m.filter((x) => x !== tag);
      // "Hata yok" ile hata etiketleri birlikte seçilemez
      return tag === NO_MISTAKE ? [NO_MISTAKE] : [...m.filter((x) => x !== NO_MISTAKE), tag];
    });
  const addTag = () => {
    const tag = newTag.trim();
    if (tag && !mistakes.includes(tag)) toggle(tag);
    setNewTag('');
  };

  // Odak pencerede, düğmede değil: oynatmayı durdurmak için basılan boşluk tuşu yanlışlıkla cevap vermesin
  useEffect(() => win.winRef.current?.focus(), []);

  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && empty) skip();
      if (e.key === 'Enter' && (e.ctrlKey || e.metaKey) && !empty) save();
      const answer = REAL_ANSWERS[Number(e.key) - 1];
      if (answer && !win.min && !(e.target as HTMLElement).closest?.('input, textarea')) setReal(answer.id);
    };
    // capture: pencere, tuşların grafiğe gitmesini kendi içinde durdurur
    window.addEventListener('keydown', k, true);
    return () => window.removeEventListener('keydown', k, true);
  });

  const win$ = (
    <div ref={win.winRef} tabIndex={-1} style={win.style} className={`review ${win.min ? 'min' : ''}`} onMouseDown={(e) => e.stopPropagation()} onKeyDown={(e) => e.stopPropagation()}>
      <div className="review-head" {...win.headProps}>
        <b>İşlem değerlendirmesi</b>
        {waiting > 0 && <span className="muted">+{waiting} bekliyor</span>}
        <span className="spacer" />
        <button className="icon-btn" title={win.min ? 'Büyüt' : 'Küçült (grafiği görmek için)'} onClick={win.toggleMin}>
          {win.min ? '▢' : '–'}
        </button>
        <button className="icon-btn" title="Atla (sonra Performans sayfasından doldurabilirsin)" onClick={skip}>
          <Icons.close />
        </button>
      </div>

      <div className="review-sum">
        <b>{t.symbol}</b>
        <span className={t.side === 'long' ? 'pos' : 'neg'}>{t.side === 'long' ? 'Long' : 'Short'}</span>
        <span className="muted">
          {fmtPrice(t.entry, spec)} → {t.exit != null ? fmtPrice(t.exit, spec) : '—'} ({reasonLabel(t.exitReason)})
        </span>
        <span className="spacer" />
        <b className={(t.pnl ?? 0) >= 0 ? 'pos' : 'neg'}>{fmtMoney(t.pnl ?? 0, true)}</b>
        <b className={(t.r ?? 0) >= 0 ? 'pos' : 'neg'}>{fmtR(t.r)}</b>
        {t.closedAt && <span className="muted">{fmtNy(t.closedAt)} NY</span>}
      </div>

      <div className="review-body">
        <div className="review-real" role="group" aria-labelledby="review-real">
          <h2 id="review-real">Gerçek hesapta bu işlemi sonuna kadar tutar mıydın?</h2>
          <div>
            {REAL_ANSWERS.map((a, i) => (
              <button key={a.id} aria-pressed={real === a.id} title={`Kısayol: ${i + 1}`} onClick={() => setReal(real === a.id ? undefined : a.id)}>
                {a.label}
              </button>
            ))}
          </div>
          {real && real !== 'yes' && (
            <textarea aria-label="Açıklama" value={realNote} placeholder={real === 'early' ? 'Nerede kapatırdın, neden?' : 'Seni ne durdururdu?'} onChange={(e) => setRealNote(e.target.value)} />
          )}
        </div>

        <label className="review-field">
          <span>Neden bu işleme girdim?</span>
          <textarea value={reason} placeholder="Setup, bias, yapı, seviye… (ör. London sweep sonrası FVG retest)" onChange={(e) => setReason(e.target.value)} />
        </label>

        <div className="review-field">
          <span>Hatalarım</span>
          {[{ label: '', tags: [NO_MISTAKE] }, ...MISTAKE_GROUPS, { label: 'Kendi', tags: ownList }].map((g) => (
            <div key={g.label} className="review-tags">
              <i>{g.label}</i>
              <div>
                {g.tags.map((tag) => (
                  <button key={tag} className={`chip ${mistakes.includes(tag) ? 'on' : ''}`} onClick={() => toggle(tag)}>
                    {tag}
                  </button>
                ))}
                {g.label === 'Kendi' && <input value={newTag} maxLength={40} placeholder="Hata ekle, Enter" aria-label="Kendi hata etiketin" onChange={(e) => setNewTag(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && !e.ctrlKey && addTag()} onBlur={addTag} />}
              </div>
            </div>
          ))}
          <textarea value={mistakeText} placeholder="Ne yanlış gitti? Planın neresinden saptım?" onChange={(e) => setMistakeText(e.target.value)} />
        </div>

        <label className="review-field">
          <span>Ders: bir dahaki sefere</span>
          <textarea value={lesson} placeholder="Aynı durumda ne yapacağım?" onChange={(e) => setLesson(e.target.value)} />
        </label>

        <div className="review-field">
          <span>İşlem kalitesi (plana uyum, sonuçtan bağımsız)</span>
          <div className="review-stars">
            {[1, 2, 3, 4, 5].map((n) => (
              <button key={n} className={(rating ?? 0) >= n ? 'on' : ''} title={`${n} / 5`} onClick={() => setRating(rating === n ? undefined : n)}>
                ★
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="review-foot">
        <button className="btn ghost" onClick={skip}>
          Atla
        </button>
        <div className="spacer" />
        <span className="muted review-hint">Ctrl+Enter: kaydet</span>
        <button className="btn primary" disabled={empty} onClick={save}>
          Kaydet
        </button>
      </div>
    </div>
  );
  return <div className={`review-layer ${win.min ? 'min' : ''}`}>{win$}</div>;
}
