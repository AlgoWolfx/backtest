import { useEffect, useRef, useState } from 'react';
import { TIMEFRAMES } from '../../core/timeframes';
import type { ChartType } from '../../prefs/chartTheme';
import { closeSession, redo, setChartTheme, setSymbol, setTf, toggleRightPanel, undo, useStore, setSessionSettings } from '../../store';
import { Icons } from '../common/icons';
import { LayoutMenu } from '../chart/LayoutMenu';
import { toggleFullscreen, useFullscreen } from '../../lib/fullscreen';
import { saveChartImage } from '../../lib/chartShot';
import { SymbolBadge } from '../common/SymbolBadge';

function ChartTypePicker() {
  const type = useStore((s) => s.chartTheme.chartType);
  const th = useStore((s) => s.chartTheme);
  return (
    <label className="btn ghost chart-type" title="Grafik türü">
      <Icons.candles />
      <select aria-label="Grafik türü" value={type} onChange={(e) => setChartTheme({ ...th, chartType: e.target.value as ChartType })}>
      {(
        [
          ['candles', 'Mumlar'],
          ['hollow', 'Boş mumlar'],
          ['bars', 'Barlar'],
          ['line', 'Çizgi'],
          ['area', 'Alan'],
        ] as const
      ).map(([id, label]) => (
        <option key={id} value={id}>
          {label}
        </option>
      ))}
      </select>
    </label>
  );
}

/** Seans / killzone katmanını açıp kapatır (ayrıntılar Grafik ayarları > Seanslar). */
function SessionToggle() {
  const s = useStore((st) => st.sessionSettings);
  return (
    <button
      className={`btn ghost ${s.enabled ? 'on' : ''}`}
      onClick={() => setSessionSettings({ ...s, enabled: !s.enabled })}
      onContextMenu={(e) => {
        e.preventDefault();
        useStore.setState({ chartSettingsOpen: true, chartSettingsTab: 'sessions' });
      }}
      title="Seans / killzone katmanı: aç-kapa. Sağ tık: seans ayarları"
    >
      <Icons.sessions /> <span className="lbl-optional">Seanslar</span>
    </button>
  );
}

function FullscreenButton() {
  const on = useFullscreen();
  return (
    <button className={`btn ghost ${on ? 'on' : ''}`} onClick={toggleFullscreen} title="Tam ekran (Shift+F)">
      {on ? <Icons.exitFullscreen /> : <Icons.fullscreen />}
    </button>
  );
}

export function TopBar() {
  const name = useStore((s) => s.session?.name);
  const symbol = useStore((s) => s.session?.symbol ?? '');
  const tf = useStore((s) => s.session?.tf);
  const ordering = useStore((s) => s.rightPanel === 'order');

  return (
    <header className="topbar">
      <button className="home-btn" title="Oturumlara dön" aria-label="Oturumlara dön" onClick={closeSession}>
        <Icons.back />
      </button>
      <SymbolPicker symbol={symbol} />
      <span className="tsep" />
      <div className="tf-group">
        {TIMEFRAMES.map((t) => (
          <button key={t.id} className={`tf ${tf === t.id ? 'on' : ''}${['2m', '3m', '30m'].includes(t.id) ? ' tf-minor' : ''}`} onClick={() => setTf(t.id)}>
            {t.label}
          </button>
        ))}
      </div>
      <span className="tsep" />
      <ChartTypePicker />
      <SessionToggle />
      <button className="btn ghost jump-btn" onClick={() => useStore.setState({ jumpOpen: true })} title="Replay tarihini değiştir">
        <Icons.calendar /> <span className="lbl-optional">Tarihe git</span>
      </button>
      <span className="tsep" />
      <button className="btn ghost undo-btn" onClick={undo} title="Geri al (Ctrl+Z)" aria-label="Geri al">
        <Icons.undo />
      </button>
      <button className="btn ghost undo-btn" onClick={redo} title="Yinele (Ctrl+Y)" aria-label="Yinele">
        <Icons.redo />
      </button>
      <div className="spacer" />
      <LayoutMenu />
      <div className="session-name" title="Oturum: her değişiklik kendiliğinden kaydedilir">
        <b>{name}</b>
        <span>Otomatik kayıt</span>
      </div>
      <span className="tsep" />
      <FullscreenButton />
      <button className="btn ghost" onClick={saveChartImage} title="Grafiğin görüntüsünü indir ve panoya kopyala" aria-label="Grafiğin görüntüsünü al">
        <Icons.camera />
      </button>
      <button className="btn pill-white" aria-pressed={ordering} onClick={() => toggleRightPanel('order')} title="Emir paneli (Shift+T)">
        Emir ver
      </button>
    </header>
  );
}

function SymbolPicker({ symbol }: { symbol: string }) {
  const symbols = useStore((s) => s.symbols);
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && setOpen(false);
    window.addEventListener('mousedown', close);
    return () => window.removeEventListener('mousedown', close);
  }, [open]);
  return (
    <div className="symbol-picker" ref={ref}>
      <button className="symbol-btn" aria-expanded={open} onClick={() => setOpen(!open)}>
        <SymbolBadge id={symbol} /> {symbol} <Icons.chevron />
      </button>
      {open && (
        <div className="menu">
          {symbols.map((s) => (
            <button
              key={s.id}
              className={`menu-item ${s.id === symbol ? 'on' : ''}`}
              disabled={!s.available}
              onClick={() => {
                setOpen(false);
                setSymbol(s.id);
              }}
            >
              <SymbolBadge id={s.id} />
              <b>{s.id}</b>
              <span>{s.available ? s.name : 'veri yok'}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
