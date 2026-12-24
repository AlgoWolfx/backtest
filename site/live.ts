// Ana sayfadaki filmler (gerçek panel kayıtları), bakiye eğrisi ve kendi kendine ilerleyen iki küçük grafik; veri, ana sayfadaki denemeyle aynı gerçek mumlar.
//   data-live="tf":     aynı gün, sırayla 5m, 15m, 30m, 1H mumlarla (düğmeyle de seçilir)
//   data-live="replay": hesap sayfalarında mum mum açılan gün
// Ekranda değilken durur; hareket azaltılmışsa sabit kalır.

import data from './demo-data.json';

type Bar = number[]; // açılış, yüksek, düşük, kapanış
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const css = (name: string) => getComputedStyle(document.documentElement).getPropertyValue(name).trim();

/** 5 dakikalık mumları n'erli birleştirir; ilk mum saat başına hizalanır. */
function merge(n: number): Bar[] {
  const out = new Map<number, Bar>();
  data.bars.forEach(([o, h, l, c], i) => {
    const key = Math.floor((data.first + i * 300) / (300 * n));
    const b = out.get(key);
    if (!b) out.set(key, [o, h, l, c]);
    else out.set(key, [b[0], Math.max(b[1], h), Math.min(b[2], l), c]);
  });
  return [...out.values()];
}

/** `line` oranına kadar mumları çizer; `fill` 0..1 arası mumların boy açılışıdır. */
function paint(canvas: HTMLCanvasElement, bars: Bar[], line: number, step: number, fill = 1) {
  const ctx = canvas.getContext('2d')!;
  const dpr = devicePixelRatio || 1;
  const w = canvas.clientWidth;
  const h = canvas.clientHeight;
  canvas.width = Math.round(w * dpr);
  canvas.height = Math.round(h * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const end = w * line;
  const seen = bars.slice(-Math.ceil(end / step));
  const top = Math.max(...seen.map((b) => b[1]));
  const low = Math.min(...seen.map((b) => b[2]));
  const y = (v: number) => 24 + ((top - v) / (top - low)) * (h - 48);
  if (line < 1) {
    ctx.fillStyle = 'rgb(255 255 255 / 0.035)'; // açılmamış taraf
    ctx.fillRect(end, 0, w - end, h);
  }
  const body = Math.max(3, Math.round(step * 0.64));
  const [down, up] = [css('--down'), css('--up')];
  seen.forEach(([o, hh, l, c], i) => {
    const cx = Math.round(end - (seen.length - i) * step + step / 2);
    const mid = y((o + c) / 2);
    const at = (v: number) => mid + (y(v) - mid) * fill;
    ctx.fillStyle = c >= o ? up : down;
    ctx.fillRect(cx, at(hh), 1, Math.max(1, at(l) - at(hh)));
    ctx.fillRect(cx - Math.floor(body / 2), at(Math.max(o, c)), body, Math.max(1, at(Math.min(o, c)) - at(Math.max(o, c))));
  });
  if (line < 1) {
    ctx.fillStyle = css('--blue');
    ctx.fillRect(Math.round(end), 0, 2, h);
  }
}

function whileVisible(el: Element, every: number, fn: () => void) {
  if (calm) return;
  let timer = 0;
  new IntersectionObserver(([e]) => {
    clearInterval(timer);
    if (e.isIntersecting) timer = window.setInterval(fn, every);
  }).observe(el);
}

const tf = document.querySelector<HTMLCanvasElement>('canvas[data-live="tf"]');
if (tf) {
  const buttons = [...document.querySelectorAll<HTMLButtonElement>('[data-merge]')];
  let bars = merge(1);
  let on = 0;
  let started = 0;
  let touched = false;
  const size = () => Math.max(7, tf.clientWidth / bars.length);
  const frame = (now: number) => {
    const p = Math.min(1, (now - started) / 450);
    paint(tf, bars, 1, size(), calm ? 1 : 1 - (1 - p) ** 4);
    if (p < 1 && !calm) requestAnimationFrame(frame);
  };
  const show = (i: number) => {
    on = i;
    bars = merge(Number(buttons[i].dataset.merge));
    buttons.forEach((b, k) => b.setAttribute('aria-pressed', String(k === i)));
    started = performance.now();
    frame(started);
  };
  buttons.forEach((b, i) =>
    b.addEventListener('click', () => {
      touched = true; // ziyaretçi seçince otomatik geçiş biter
      show(i);
    }),
  );
  whileVisible(tf, 2600, () => !touched && show((on + 1) % buttons.length));
  new ResizeObserver(() => paint(tf, bars, 1, size())).observe(tf);
}

const replay = document.querySelector<HTMLCanvasElement>('canvas[data-live="replay"]');
if (replay) {
  const first = 90;
  let n = calm ? data.open : first;
  const draw = () => paint(replay, data.bars.slice(0, n), 0.72, 12);
  whileVisible(replay, 700, () => {
    n = n < data.bars.length ? n + 1 : first;
    draw();
  });
  new ResizeObserver(draw).observe(replay);
}

/* Filmler yalnızca ekrandayken oynar; hareket azaltılmışsa ziyaretçi başlatana kadar ilk kare durur. */
for (const film of document.querySelectorAll<HTMLElement>('.film')) {
  const video = film.querySelector('video')!;
  const button = film.querySelector('button')!;
  let wanted = !calm;
  let seen = false;
  const sync = () => {
    if (wanted && seen) video.play().catch(() => {}); // tarayıcı izin vermezse poster kalır
    else video.pause();
    film.classList.toggle('paused', !wanted);
    button.setAttribute('aria-label', wanted ? 'Animasyonu durdur' : 'Animasyonu oynat');
  };
  button.addEventListener('click', () => {
    wanted = !wanted;
    sync();
  });
  new IntersectionObserver(
    ([e]) => {
      seen = e.isIntersecting;
      sync();
    },
    { threshold: 0.25 },
  ).observe(film);
}

const curve = document.querySelector<SVGSVGElement>('.curve svg');
if (curve && !calm) {
  new IntersectionObserver(
    ([e]) => {
      if (!e.isIntersecting) return;
      curve.querySelector('.curve-line')!.animate([{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }], { duration: 2200, easing: 'cubic-bezier(0.65, 0, 0.35, 1)' });
      curve.querySelector('.curve-fill')!.animate([{ opacity: 0 }, { opacity: 0, offset: 0.5 }, { opacity: 1 }], 2600);
      curve.querySelector('.curve-end')!.animate([{ opacity: 0 }, { opacity: 0, offset: 0.92 }, { opacity: 1 }], 2300);
    },
    { threshold: 0.5 },
  ).observe(curve);
}
