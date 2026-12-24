import { cancelTicket, marketOrder, startTicket, useStore } from '../../store';
import { SessionStrip } from '../replay/SessionStrip';
import { ReplayClock, ReplayControls } from '../replay/ReplayControls';

/** Replay kumandası. Emir paneli kapalıyken Buy / Sell burada durur (son seçilen emir tipi ve boyutla). */
export function BottomBar() {
  const orderPanel = useStore((s) => s.orderPanel);
  return (
    <footer className="bottombar">
      <SessionStrip />
      {!orderPanel && <QuickOrder />}
      <ReplayControls />
      <ReplayClock />
    </footer>
  );
}

function QuickOrder() {
  const kind = useStore((s) => s.orderKind);
  const ticket = useStore((s) => s.ticket);
  const order = (side: 'long' | 'short', quick: boolean) => {
    if (quick) return marketOrder(side);
    if (ticket && ticket.side === side && ticket.kind === kind) return cancelTicket();
    startTicket(side);
  };
  return (
    <div className="trade-btns">
      <button className={`sell ${ticket?.side === 'short' ? 'armed' : ''}`} onClick={(e) => order('short', e.shiftKey)} title="Sell: grafikte SL ve TP noktalarını seç (Shift+tık: ATR'ye göre hızlı emir)">
        Sell
      </button>
      <button className={`buy ${ticket?.side === 'long' ? 'armed' : ''}`} onClick={(e) => order('long', e.shiftKey)} title="Buy: grafikte SL ve TP noktalarını seç (Shift+tık: ATR'ye göre hızlı emir)">
        Buy
      </button>
    </div>
  );
}
