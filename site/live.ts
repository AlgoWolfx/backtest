// Ana sayfadaki filmler (gerçek panel kayıtları) ve hesap sayfalarında mum mum açılan gün;
// veri, ana sayfadaki denemeyle aynı gerçek mumlar. Ekranda değilken durur; hareket azaltılmışsa sabit kalır.

import data from './demo-data.json';

type Bar = number[]; // açılış, yüksek, düşük, kapanış
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const css = (name: string) => getComputedStyle(document.documentElement).getPropertyValue(name).trim();

/** `line` oranına kadar mumları çizer; sağı açılmamış taraftır. */
function paint(canvas: HTMLCanvasElement, bars: Bar[], line: number, step: number) {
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
  ctx.fillStyle = 'rgb(255 255 255 / 0.035)'; // açılmamış taraf
  ctx.fillRect(end, 0, w - end, h);
  const body = Math.max(3, Math.round(step * 0.64));
  const [down, up] = [css('--down'), css('--up')];
  seen.forEach(([o, hh, l, c], i) => {
    const cx = Math.round(end - (seen.length - i) * step + step / 2);
    ctx.fillStyle = c >= o ? up : down;
    ctx.fillRect(cx, y(hh), 1, Math.max(1, y(l) - y(hh)));
    ctx.fillRect(cx - Math.floor(body / 2), y(Math.max(o, c)), body, Math.max(1, y(Math.min(o, c)) - y(Math.max(o, c))));
  });
  ctx.fillStyle = css('--soft');
  ctx.fillRect(Math.round(end), 0, 1, h);
}

function whileVisible(el: Element, every: number, fn: () => void) {
  if (calm) return;
  let timer = 0;
  new IntersectionObserver(([e]) => {
    clearInterval(timer);
    if (e.isIntersecting) timer = window.setInterval(fn, every);
  }).observe(el);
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
