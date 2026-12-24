// Replay çubuğunun üstündeki ince seans şeridi: NY gününün (17:00'den 17:00'ye) neresindeyiz, seans ne zaman bitiyor.
// Saatler, adlar ve renkler Grafik ayarları > Seanslar'dan gelir; grafiğe hiçbir şey çizmez.

import { useMemo } from 'react';
import { DAY_MIN, fmtHm, parseHm, sessionStrip, stripMinute } from '../../core/sessions';
import { forwardToNyTime, useStore } from '../../store';

export const leftText = (min: number) => (min >= 60 ? `${Math.floor(min / 60)} sa ${min % 60 ? `${min % 60} dk` : ''}`.trim() : `${min} dk`);
const pct = (min: number) => `${(min / DAY_MIN) * 100}%`;

/** Şu an hangi seanstayız, sıradaki hangisi; go: o NY saatine ilerler. */
export function useSessionNow() {
  const replayTime = useStore((s) => s.session?.replayTime ?? 0);
  const sessions = useStore((s) => s.sessionSettings.sessions);
  const parts = useMemo(() => sessionStrip(sessions), [sessions]);
  const now = stripMinute(replayTime);
  const active = parts.find((p) => p.from <= now && now < p.to);
  const next = parts.filter((p) => p.from > now).sort((a, b) => a.from - b.from)[0];
  const go = (hm: string) => {
    const m = parseHm(hm)!;
    forwardToNyTime(Math.floor(m / 60), m % 60);
  };
  return { parts, now, active, next, go };
}

export function SessionStrip() {
  const { parts, now, active, next, go } = useSessionNow();
  if (!parts.length) return null;

  return (
    <div className="strip">
      <span className="strip-now">
        {active ? (
          <>
            <b>{active.def.name}</b> bitmesine {leftText(active.end - now)}
          </>
        ) : next ? (
          <>
            Sıradaki <b>{next.def.name}</b> {next.def.start}
          </>
        ) : (
          'Bugün başka seans yok'
        )}
      </span>
      <div className="strip-track">
        {parts.map((p, i) => {
          const past = p.to <= now;
          const on = p === active;
          const target = on ? p.def.end : p.def.start;
          return (
            <button
              key={p.def.id + p.from}
              className={on ? 'on' : ''}
              disabled={past}
              style={{ left: pct(p.from), width: pct(p.to - p.from), borderColor: p.def.color, zIndex: parts.length - i }}
              title={`${p.def.name} ${p.def.start}-${p.def.end} NY${past ? '' : on ? ': bitişine git' : ': başlangıcına git'}`}
              aria-label={past ? `${p.def.name} bitti` : `${p.def.name} ${on ? 'bitişine' : 'başlangıcına'} git, ${target} New York`}
              onClick={() => go(target)}
            >
              {p.label && p.def.name}
            </button>
          );
        })}
        <i className="strip-pos" style={{ left: pct(now) }} title={`${fmtHm((now + 17 * 60) % DAY_MIN)} NY`} />
      </div>
    </div>
  );
}
