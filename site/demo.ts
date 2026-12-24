// Ana sayfadaki oynanabilir replay: gerçek EURUSD 5 dakikalık mumları, gelecek kapalı.
// Kurallar panelle aynı: önce stop denetlenir, boşlukla geçilirse çıkış açılış fiyatından yazılır.

import data from './demo-data.json';

type Bar = [open: number, high: number, low: number, close: number];
interface Position {
  side: 1 | -1;
  entry: number;
  at: number;
  /** Kapandıysa: sonuç ve kapandığı mum. Kutu, yeni işlem açılana kadar grafikte kalır. */
  closed?: { r: number; at: number };
}

const bars = data.bars as Bar[];
const PIP = 10; // fiyatlar 5 basamaklı tam sayı
const STOP = 10 * PIP;
const TARGET = 2 * STOP;
const UP = '#089981';
const DOWN = '#f23645';
const INK = '#ededeb';
const SOFT = '#8f9297';
const FOOT = 26; // zaman ekseni

const canvas = document.querySelector<HTMLCanvasElement>('.replay canvas')!;
const status = document.querySelector<HTMLElement>('.replay-status')!;
const next = document.querySelector<HTMLButtonElement>('[data-next]')!;
const againButton = document.querySelector<HTMLButtonElement>('[data-again]')!;
const sides = [...document.querySelectorAll<HTMLButtonElement>('[data-side]')];
const ctx = canvas.getContext('2d')!;
const calm = matchMedia('(prefers-reduced-motion: reduce)');

const INTRO = calm.matches ? 0 : 14; // açılışta son mumlar tek tek gelir, sonra söz ziyaretçinin
let shown = data.open - INTRO;
let pos: Position | null = null;
let done: Position | null = null;
let total = 0;
let trades = 0;
let auto = 0;

// sayılar paneldeki gibi noktalı
const price = (v: number) => (v / 1e5).toFixed(5);
const pips = (v: number) => `${v < 0 ? '−' : '+'}${Math.abs(v / PIP).toFixed(1)} pip`;
const rText = (r: number) => `${r < 0 ? '−' : '+'}${Math.abs(r).toFixed(1)}R`;
const clock = new Intl.DateTimeFormat('tr-TR', { timeZone: 'America/New_York', hour: '2-digit', minute: '2-digit' });

/* ---- hareket: kritik sönümlü yay, her an yeni hedefe döner ---- */
class Spring {
  v = 0;
  constructor(
    public x: number,
    public to = x,
  ) {}
  step(dt: number) {
    const w = 16;
    this.v += (w * w * (this.to - this.x) - 2 * w * this.v) * dt;
    this.x += this.v * dt;
    return Math.abs(this.to - this.x) > 0.02 || Math.abs(this.v) > 0.05;
  }
  jump() {
    this.x = this.to;
    this.v = 0;
  }
}
const scroll = new Spring(shown);
const hi = new Spring(0);
const lo = new Spring(0);

const layout = () => {
  const full = canvas.clientWidth;
  const narrow = full < 560;
  const axis = narrow ? 58 : 68; // fiyat ekseni
  const w = full - axis;
  return { full, axis, w, h: canvas.clientHeight - FOOT, line: Math.round(w * (narrow ? 0.74 : 0.7)), step: narrow ? 8 : Math.max(9, Math.min(13, w / 80)) };
};

function aim() {
  const { line, step } = layout();
  const seen = bars.slice(Math.max(0, shown - Math.ceil(line / step)), shown);
  let top = Math.max(...seen.map((b) => b[1]));
  let bottom = Math.min(...seen.map((b) => b[2]));
  const box = pos ?? done;
  if (box) {
    top = Math.max(top, box.entry + (box.side > 0 ? TARGET : STOP));
    bottom = Math.min(bottom, box.entry - (box.side > 0 ? STOP : TARGET));
  }
  hi.to = top;
  lo.to = bottom;
  scroll.to = shown;
}

function draw() {
  const { full, axis, w, h, line, step } = layout();
  const dpr = devicePixelRatio || 1;
  if (canvas.width !== Math.round(full * dpr) || canvas.height !== Math.round((h + FOOT) * dpr)) {
    canvas.width = Math.round(full * dpr);
    canvas.height = Math.round((h + FOOT) * dpr);
  }
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, full, h + FOOT);
  ctx.fillStyle = 'rgb(255 255 255 / 0.035)'; // açılmamış taraf
  ctx.fillRect(line, 0, w - line, h);
  const y = (v: number) => 28 + ((hi.x - v) / (hi.x - lo.x || 1)) * (h - 56);
  const x = (i: number) => line - (scroll.x - i) * step;
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';

  // işlem kutusu: açıkken hedef ve stop bölgesi kapalı alana uzanır, kapanınca çıkış mumunda biter
  const box = pos ?? done;
  if (box) {
    const x0 = Math.max(0, x(box.at));
    const x1 = box.closed ? x(box.closed.at) : w;
    const target = box.entry + box.side * TARGET;
    const stop = box.entry - box.side * STOP;
    const zone = (to: number, color: string) => {
      ctx.fillStyle = color;
      ctx.fillRect(x0, Math.min(y(box.entry), y(to)), x1 - x0, Math.abs(y(to) - y(box.entry)));
    };
    if (x1 > x0) {
      zone(target, 'rgb(8 153 129 / 0.22)');
      zone(stop, 'rgb(242 54 69 / 0.2)');
      ctx.font = '600 13px Archivo, sans-serif';
      for (const [v, label, color] of [
        [target, 'Hedef', '#3cc9b0'],
        [box.entry, 'Giriş', INK],
        [stop, 'Stop', '#ff7a85'],
      ] as const) {
        ctx.fillStyle = color;
        ctx.fillRect(x0, Math.round(y(v)), x1 - x0, 1);
        if (!box.closed) ctx.fillText(label, line + 12, y(v) + (v === Math.min(target, stop) ? -12 : 13));
      }
    }
    if (box.closed) {
      ctx.fillStyle = box.closed.r > 0 ? '#22b99f' : '#ff5966';
      ctx.font = `680 ${full < 560 ? 20 : 52}px Archivo, sans-serif`;
      ctx.fillText(rText(box.closed.r), line + 14, h / 2);
    }
  }

  // mumlar
  const body = Math.max(3, Math.round(step * 0.7));
  for (let i = Math.max(0, Math.floor(scroll.x - line / step) - 1); i < shown; i++) {
    const [o, hh, l, c] = bars[i];
    const cx = Math.round(x(i) + step / 2);
    ctx.fillStyle = c >= o ? UP : DOWN;
    ctx.fillRect(cx, y(hh), 1, Math.max(1, y(l) - y(hh)));
    const top = Math.round(y(Math.max(o, c)));
    ctx.fillRect(cx - Math.floor(body / 2), top, body, Math.max(1, Math.round(y(Math.min(o, c))) - top));
  }

  // eksenler: fiyat sağda, New York saati altta
  ctx.clearRect(w, 0, axis, h + FOOT);
  ctx.fillStyle = '#2a2c30';
  ctx.fillRect(w, 0, 1, h);
  ctx.fillRect(0, h, full, 1);
  ctx.font = '500 12px Archivo, sans-serif';
  ctx.fillStyle = SOFT;
  const gap = [5, 10, 20, 50, 100].map((n) => n * PIP).find((n) => (n / (hi.x - lo.x || 1)) * (h - 56) > 44) ?? 100 * PIP;
  for (let v = Math.ceil((lo.x - gap) / gap) * gap; v <= hi.x + gap; v += gap) if (y(v) > 10 && y(v) < h - 8 && Math.abs(y(v) - y(bars[shown - 1][3])) > 17) ctx.fillText(price(v), w + 8, y(v));
  ctx.textAlign = 'center';
  for (let i = Math.max(0, Math.floor(scroll.x - line / step)); i < shown - 5; i++) {
    const t = data.first + i * 300;
    if (t % 3600 === 0 && x(i) > 20) ctx.fillText(clock.format(t * 1000), x(i) + step / 2, h + FOOT / 2 + 1);
  }

  // replay çizgisi ve anlık fiyat
  ctx.fillStyle = SOFT;
  ctx.fillRect(Math.round(line), 0, 1, h);
  const tag = (cx: number, cy: number, tw: number, text: string, color: string) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.roundRect(cx - tw / 2, cy - 10, tw, 20, 4);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.font = '600 12px Archivo, sans-serif';
    ctx.fillText(text, cx, cy + 1);
  };
  tag(Math.round(line), h + FOOT / 2, 46, clock.format((data.first + shown * 300) * 1000), '#3a3d42');
  const [o, , , c] = bars[shown - 1];
  const now = c >= o ? UP : '#cf2d3b';
  ctx.fillStyle = now;
  for (let i = 0; i < w; i += 5) ctx.fillRect(i, Math.round(y(c)), 2, 1);
  tag(w + axis / 2, y(c), axis - 6, price(c), now === UP ? '#067a67' : now);
}

let frame = 0;
let last = 0;
function tick(now: number) {
  const dt = Math.min(0.032, (now - last) / 1000);
  last = now;
  let moving = false;
  for (const s of [scroll, hi, lo]) moving = s.step(dt) || moving;
  if (!moving) for (const s of [scroll, hi, lo]) s.jump();
  draw();
  frame = moving ? requestAnimationFrame(tick) : 0;
}
function animate() {
  aim();
  readout();
  if (calm.matches) {
    for (const s of [scroll, hi, lo]) s.jump();
    return draw();
  }
  if (!frame) {
    last = performance.now();
    frame = requestAnimationFrame(tick);
  }
}

/* ---- işlem ---- */
const cell = (name: string) => document.querySelector<HTMLElement>(`[data-${name}]`)!;
/** Grafiğin üstündeki OHLC satırı ve altındaki giriş / stop / hedef / K/Z. */
function readout() {
  const bar = bars[shown - 1];
  ['o', 'h', 'l', 'c'].forEach((k, i) => (cell(k).textContent = price(bar[i])));
  const diff = bar[3] - bar[0];
  cell('change').textContent = `${diff < 0 ? '−' : '+'}${price(Math.abs(diff))} (${((Math.abs(diff) / bar[0]) * 100).toFixed(2)}%)`;
  document.querySelector('.ohlc')!.classList.toggle('fall', diff < 0);
  const box = pos ?? done;
  cell('entry-label').textContent = box ? 'Giriş' : 'Fiyat';
  cell('entry').textContent = price(box?.entry ?? bar[3]);
  cell('stop').textContent = box ? price(box.entry - box.side * STOP) : `${STOP / PIP} pip`;
  cell('target').textContent = box ? price(box.entry + box.side * TARGET) : `${TARGET / PIP} pip`;
  const r = done?.closed?.r ?? (pos ? ((bar[3] - pos.entry) * pos.side) / STOP : 0);
  cell('pnl').textContent = box ? rText(r) : '0.0R';
  cell('pnl').className = r > 0 ? 'gain' : r < 0 ? 'loss' : '';
}
function say(text: string) {
  status.textContent = text;
}
function refresh() {
  const over = shown >= bars.length;
  for (const b of sides) b.disabled = !!pos || over;
  next.disabled = over;
  againButton.hidden = !!pos || (!trades && !over);
  if (pos) say(`${pos.side > 0 ? 'Long' : 'Short'} açık, ${pips((bars[shown - 1][3] - pos.entry) * pos.side)}.`);
  animate();
}
function close(exit: number) {
  const r = ((exit - pos!.entry) * pos!.side) / STOP;
  total += r;
  trades++;
  done = { ...pos!, closed: { r, at: shown } };
  pos = null;
  refresh();
  say(`${r > 0 ? 'Hedefe ulaştı' : 'Stop oldu'}: ${rText(r)}.${trades > 1 ? ` ${trades} işlemde toplam ${rText(total)}.` : ''}`);
}
function open(side: 1 | -1) {
  if (pos || shown >= bars.length) return;
  done = null;
  pos = { side, entry: bars[shown - 1][3], at: shown };
  refresh();
  auto = window.setTimeout(run, 500);
}
/** İşlem açılınca mumlar kendiliğinden gelir; "Sonraki mum" ya da ok tuşu devralır. */
function run() {
  if (!pos || shown >= bars.length) return;
  advance();
  auto = window.setTimeout(run, 420);
}
function restart() {
  clearTimeout(auto);
  shown = data.open;
  pos = done = null;
  total = trades = 0;
  refresh();
  say('Baştan başladın. Al, sat ya da bekle.');
}
function advance() {
  clearTimeout(auto);
  if (shown >= bars.length) return;
  const [o, h, l] = bars[shown++];
  if (pos) {
    const s = pos.side;
    const stop = pos.entry - s * STOP;
    const target = pos.entry + s * TARGET;
    if ((s > 0 ? l : h) * s <= stop * s) return close(o * s < stop * s ? o : stop);
    if ((s > 0 ? h : l) * s >= target * s) return close(o * s > target * s ? o : target);
  }
  refresh();
  if (shown >= bars.length) say(`Bu günün örneği burada bitiyor.${trades ? ` ${trades} işlem, toplam ${rText(total)}.` : ''} Kendi tarihini seçmek için kayıt ol.`);
  else if (!pos) say('Pozisyon yok. Al, sat ya da bekle.');
}

againButton.addEventListener('click', restart);
for (const b of sides) b.addEventListener('click', () => open(b.dataset.side === 'long' ? 1 : -1));

// Basılı tutunca mumlar art arda açılır; işlem kapanınca durur.
let hold = 0;
const release = () => clearTimeout(hold);
next.addEventListener('pointerdown', (e) => {
  if (e.button) return;
  const again = () => {
    const had = !!pos;
    advance();
    if (shown < bars.length && had === !!pos) hold = window.setTimeout(again, 110);
  };
  again();
  clearTimeout(hold);
  if (shown < bars.length) hold = window.setTimeout(again, 380);
});
for (const e of ['pointerup', 'pointerleave', 'pointercancel']) next.addEventListener(e, release);
next.addEventListener('click', (e) => {
  if (e.detail === 0) advance(); // klavye (Enter / Boşluk)
});
addEventListener('keydown', (e) => {
  if (e.key !== 'ArrowRight' || e.ctrlKey || e.altKey || e.metaKey || canvas.getBoundingClientRect().bottom < 0) return;
  e.preventDefault();
  if (!intro) advance();
});

new ResizeObserver(() => {
  aim();
  for (const s of [scroll, hi, lo]) s.jump();
  draw();
}).observe(canvas);
readout();
document.fonts.ready.then(draw);

let intro = INTRO;
function playIntro() {
  if (!intro) return refresh();
  shown++;
  intro--;
  animate();
  setTimeout(playIntro, 90);
}
for (const b of [...sides, next]) b.disabled = INTRO > 0;
setTimeout(() => {
  playIntro();
}, 350);
const enable = setInterval(() => {
  if (intro) return;
  clearInterval(enable);
  next.disabled = false;
  refresh();
}, 50);
