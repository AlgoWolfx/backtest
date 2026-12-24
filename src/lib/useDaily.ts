import { useEffect, useRef, useState } from 'react';
import type { SymbolInfo } from '../core/data';
import type { Day } from '../core/preview';

/** Tüm paritelerin günlük mumları; ekran ilk kez açılınca bir defa indirilir. */
export function useDaily(symbols: SymbolInfo[], active = true) {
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
