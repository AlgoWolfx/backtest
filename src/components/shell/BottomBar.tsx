import { useStore } from '../../store';
import { FavToolbar } from '../chart/FavToolbar';
import { Icons } from '../common/icons';
import { ReplayClock, ReplayControls } from '../replay/ReplayControls';
import { SessionStrip } from '../replay/SessionStrip';
import { AccountInfo } from './AccountMeters';

/** Grafiğin hemen altındaki satır (TradingView'de tarih aralığı çubuğu): seans şeridi, replay kumandası, saat. */
export function ReplayBar() {
  return (
    <div className="replaybar">
      <SessionStrip />
      <ReplayControls />
      <ReplayClock />
    </div>
  );
}

/** En alttaki hesap çubuğu: işlem tablosunu açar; favori araçlar taşınmadıysa sağ ucunda durur. */
export function BottomBar() {
  const panelOpen = useStore((s) => s.panelOpen);
  const active = useStore((s) => s.session?.trades.filter((t) => t.status === 'open' || t.status === 'pending').length ?? 0);
  return (
    <footer className="bottombar">
      <button className="btn ghost" aria-expanded={panelOpen} onClick={() => useStore.setState({ panelOpen: !panelOpen })} title="İşlem tablosunu aç / kapat">
        İşlemler{active ? <span className="badge">{active}</span> : null}
        <span className={`chev ${panelOpen ? 'up' : ''}`}>
          <Icons.chevron />
        </span>
      </button>
      <AccountInfo />
      <FavToolbar />
    </footer>
  );
}
