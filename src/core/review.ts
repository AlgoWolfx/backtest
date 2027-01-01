// İşlem sonrası değerlendirme: hata etiketleri ve Performans sayfası için toplamlar (saf fonksiyonlar).

import { breakdown, closedTrades, type BreakdownRow } from './stats';
import type { Trade } from './trading';

/** Hızlı seçilen hata etiketleri (serbest metinle birlikte kullanılır). */
export const MISTAKE_GROUPS = [
  { label: 'Giriş', tags: ['Erken giriş', 'Geç giriş', 'Setup yoktu / plansız', 'Karşı trend', 'Haber / seans dışı'] },
  { label: 'Risk', tags: ['Stop çok dar', 'Stop çok geniş', 'Stopu oynattım', 'Aşırı risk / lot'] },
  { label: 'Çıkış', tags: ['Erken çıktım', 'Çok geç çıktım'] },
  { label: 'Psikoloji', tags: ['FOMO', 'İntikam işlemi'] },
];
export const MISTAKE_TAGS = MISTAKE_GROUPS.flatMap((g) => g.tags);

/** "Gerçek hesapta bu işlemi sonuna kadar tutar mıydın?" */
export const REAL_ANSWERS = [
  { id: 'yes', label: 'Evet, tutardım' },
  { id: 'early', label: 'Erken kapatırdım' },
  { id: 'no', label: 'Hiç girmezdim' },
] as const;
const NO_ANSWER = 'Cevaplanmadı';
export const realLabel = (t: Trade) => REAL_ANSWERS.find((a) => a.id === t.review?.real)?.label;

/** Kullanıcının daha önce eklediği kendi hata etiketleri. */
export function ownTags(trades: Trade[]): string[] {
  return [...new Set(trades.flatMap((t) => t.review?.mistakes ?? []))].filter((m) => m !== NO_MISTAKE && !MISTAKE_TAGS.includes(m));
}

/** Cevaba göre döküm: "tutardım" satırı, gerçekte alınabilecek sonuca en yakın olandır. Hiç cevap yoksa boş. */
export function realBreakdown(trades: Trade[]): BreakdownRow[] {
  const rows = breakdown(trades, (t) => realLabel(t) ?? NO_ANSWER, [...REAL_ANSWERS.map((a) => a.label), NO_ANSWER]);
  return rows.some((r) => r.key !== NO_ANSWER) ? rows : [];
}

/** Hata yoksa seçilen etiket: işlem kurala uygundu. */
export const NO_MISTAKE = 'Hata yok';

/** İşleme yazılmış değerlendirme içeriği var mı (yalnızca atlanmış / boş kayıt değil). */
export function hasReview(t: Trade): boolean {
  const r = t.review;
  if (!r) return false;
  return !!(r.real || r.reason.trim() || r.mistakeText.trim() || r.lesson.trim() || r.mistakes.length || r.rating);
}

/**
 * Hata etiketlerine göre döküm: etiket başına işlem sayısı, kazanma oranı, toplam R ve net K/Z.
 * Bir işlem birden fazla etikete sayılır. Çok işlem yapılan (maliyetli) hatalar üstte.
 */
export function mistakeBreakdown(trades: Trade[]): BreakdownRow[] {
  const groups = new Map<string, Trade[]>();
  for (const t of closedTrades(trades)) {
    for (const tag of new Set(t.review?.mistakes ?? [])) {
      const g = groups.get(tag);
      if (g) g.push(t);
      else groups.set(tag, [t]);
    }
  }
  const rows: BreakdownRow[] = [...groups.entries()].map(([key, g]) => ({
    key,
    trades: g.length,
    winRate: (g.filter((t) => t.result === 'win').length / g.length) * 100,
    totalR: g.reduce((a, t) => a + (t.r ?? 0), 0),
    net: g.reduce((a, t) => a + (t.pnl ?? 0), 0),
  }));
  // "Hata yok" en sona; diğerleri en çok zarar ettirenden başlayarak
  return rows.sort((a, b) => (a.key === NO_MISTAKE ? 1 : 0) - (b.key === NO_MISTAKE ? 1 : 0) || a.net - b.net);
}

export interface ReviewSummary {
  closed: number;
  reviewed: number;
  /** Puan verilen işlemlerin ortalaması (1-5); hiç yoksa null */
  avgRating: number | null;
}

export function reviewSummary(trades: Trade[]): ReviewSummary {
  const closed = closedTrades(trades);
  const rated = closed.filter((t) => t.review?.rating);
  return {
    closed: closed.length,
    reviewed: closed.filter(hasReview).length,
    avgRating: rated.length ? rated.reduce((a, t) => a + t.review!.rating!, 0) / rated.length : null,
  };
}
