import { useEffect, useMemo, useRef } from 'react';
import { tradingDay } from '../../../shared/nytime.js';
import { closedDays, type Day } from '../../core/preview';
import type { SymbolInfo } from '../../core/data';
import { fmtDay } from '../../lib/format';
import { drawMiniChart } from '../../lib/miniChart';
import { Icons } from '../common/icons';

const MIN_DAYS = 30; // sürgünün solunda en az bu kadar geçmiş kalır
const iso = (day: number) => new Date(day * 86400_000).toISOString().slice(0, 10);

/** Başlangıç gününü seçme: günlük grafik, altında bütün yılların üstünde sürüklenen gün sürgüsü. */
export function SetupChart({ symbol, days, startTime, date, range, onDate, onRandom }: { symbol?: SymbolInfo; days?: Day[] | null; startTime: number | null; date: string; range?: [string, string]; onDate: (d: string) => void; onRandom: () => void }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const seen = useMemo(() => (days && startTime != null ? closedDays(days, startTime) : []), [days, startTime]);
  const scale = symbol?.meta?.scale ?? 1;
  const digits = symbol?.digits ?? 2;

  useEffect(() => {
    const c = canvas.current!;
    const draw = () => {
      c.getContext('2d')!.clearRect(0, 0, c.width, c.height);
      drawMiniChart(c, seen.map(([k, ...ohlc]) => [k * 86400 + 17 * 3600, ...ohlc]), { scale, digits, step: 9, ahead: 0.12 });
    };
    draw();
    const ro = new ResizeObserver(draw);
    ro.observe(c);
    return () => ro.disconnect();
  }, [seen, scale, digits]);

  const at = seen.length; // seçilen günün günlük listedeki yeri
  const max = days ? days.length - 1 : 0;
  const open = !!days && startTime != null && days[at]?.[0] === tradingDay(startTime); // seçilen gün piyasa açık mı
  // 17:00 ve sonrası ertesi işlem gününe aittir (Asya 20:00 gibi): takvim günü bir önceki gündür
  const calendar = Math.floor(Date.parse(date) / 86400_000);
  const shift = startTime != null ? tradingDay(startTime) - calendar : 0;
  const go = (i: number) => days && onDate(iso(days[Math.max(MIN_DAYS, Math.min(max, i))][0] - shift));
  const span = (d: Day) => (d[2] - d[3]) / scale / (symbol?.pip ?? 1);
  const last = seen[seen.length - 1];
  const last20 = seen.slice(-20);
  const size = (v: number) => `${v.toFixed(0)} ${symbol?.pipLabel}`;

  return (
    <section className="last setup-chart" aria-label="Başlangıç günü">
      <header>
        <div className="last-title">
          <h1>{startTime != null ? fmtDay(calendar) : 'Gün seç'}</h1>
          <p>{symbol?.name}, günlük grafik. Çizginin sağı testte açılacak.</p>
        </div>
        {last && (
          <dl>
            <div>
              <dt>Önceki gün</dt>
              <dd>{size(span(last))}</dd>
            </div>
            <div>
              <dt>20 gün ortalaması</dt>
              <dd>{size(last20.reduce((a, d) => a + span(d), 0) / last20.length)}</dd>
            </div>
          </dl>
        )}
      </header>
      <div className="last-chart">
        <canvas ref={canvas} role="img" aria-label={`${symbol?.id ?? ''} günlük grafik, başlangıç gününe kadar`} />
        {days === null && <p className="chart-note">Günlük grafik yüklenemedi. Günü aşağıdan seçebilirsin.</p>}
      </div>
      {days && days.length > MIN_DAYS && <Timeline days={days} at={at} max={max} onPick={go} />}
      <div className="day-pick">
        <button className="btn" aria-label="Önceki gün" disabled={!days || at <= MIN_DAYS} onClick={() => go(at - 1)}>
          <Icons.back />
        </button>
        <input type="date" aria-label="Başlangıç günü" value={date} min={range?.[0]} max={range?.[1]} onChange={(e) => onDate(e.target.value)} />
        <button className="btn next" aria-label="Sonraki gün" disabled={!days || at >= max} onClick={() => go(open ? at + 1 : at)}>
          <Icons.back />
        </button>
        <button className="btn random" title="Verinin olduğu rastgele bir hafta içi gün seç (saat aynı kalır)" disabled={!range} onClick={onRandom}>
          Rastgele gün
        </button>
      </div>
    </section>
  );
}

/** Yılların üstünde sürgü: çizgi yalnızca seçilen güne kadar çizilir, gelecek fiyat ele verilmez. */
function Timeline({ days, at, max, onPick }: { days: Day[]; at: number; max: number; onPick: (i: number) => void }) {
  const years = useMemo(() => {
    const out: { y: number; i: number }[] = [];
    days.forEach(([k], i) => {
      const y = new Date(k * 86400_000).getUTCFullYear();
      if (y !== out[out.length - 1]?.y) out.push({ y, i });
    });
    return out;
  }, [days]);
  const closes = days.slice(0, at).map((d) => d[4]);
  const lo = Math.min(...closes);
  const hi = Math.max(...closes);
  const points = closes.map((c, i) => `${i},${(96 - ((c - lo) / (hi - lo || 1)) * 92).toFixed(1)}`).join(' ');
  return (
    <div className="timeline">
      <div className="timeline-plot">
        <svg viewBox={`0 0 ${max} 100`} preserveAspectRatio="none" aria-hidden="true">
          <polyline points={points} />
        </svg>
        <input type="range" min={0} max={max} value={Math.min(at, max)} onChange={(e) => onPick(Number(e.target.value))} aria-label="Başlangıç günü" aria-valuetext={fmtDay(days[Math.min(at, max)][0])} />
      </div>
      <div className="timeline-years" aria-hidden="true">
        {years.map(({ y, i }) => (
          <span key={y} style={{ left: `${(i / max) * 100}%` }}>
            {y}
          </span>
        ))}
      </div>
    </div>
  );
}
