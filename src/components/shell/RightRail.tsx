import { toggleRightPanel, useStore } from '../../store';
import { Icons } from '../common/icons';

/** Sağ kenardaki simge çubuğu (TradingView gibi): panelleri açar. */
export function RightRail() {
  const panel = useStore((s) => s.rightPanel);
  const objects = useStore((s) => s.objectsOpen);
  const items = [
    { label: 'İzleme listesi', icon: Icons.watch, on: panel === 'watch', go: () => toggleRightPanel('watch') },
    { label: 'Emir paneli (Shift+T)', icon: Icons.order, on: panel === 'order', go: () => toggleRightPanel('order') },
    { label: 'Çizim listesi', icon: Icons.layers, on: objects, go: () => useStore.setState({ objectsOpen: !objects }) },
    { label: 'Tarihe git', icon: Icons.calendar, on: false, go: () => useStore.setState({ jumpOpen: true }) },
    { label: 'Performans ve işlem günlüğü', icon: Icons.chart, on: false, go: () => useStore.setState({ perfOpen: true }) },
  ];
  return (
    <nav className="rail" aria-label="Paneller">
      {items.map((x) => (
        <button key={x.label} className={`tool ${x.on ? 'on' : ''}`} title={x.label} aria-label={x.label} aria-pressed={x.on} onClick={x.go}>
          <x.icon />
        </button>
      ))}
      <div className="spacer" />
      <button className="tool" title="Grafik ayarları" aria-label="Grafik ayarları" onClick={() => useStore.setState({ chartSettingsOpen: true })}>
        <Icons.settings />
      </button>
    </nav>
  );
}
