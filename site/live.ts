// Ana sayfadaki filmler (gerçek panel kayıtları) ve hesap sayfalarında mum mum açılan gün;
// veri, ana sayfadaki denemeyle aynı gerçek mumlar. Ekranda değilken durur; hareket azaltılmışsa sabit kalır.

import { drawMiniChart } from '../src/lib/miniChart';
import data from './demo-data.json';

const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const px = (v: number) => (v / 1e5).toFixed(5);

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
  const bars = data.bars.map((b, i) => [data.first + i * 300, ...b]);
  const ohlc = document.querySelector<HTMLElement>('[data-ohlc]')!;
  const first = 90;
  // Giriş ile kayıt arasında geçince gün kaldığı mumdan sürer
  let n = calm ? data.open : Number(sessionStorage.getItem('mum')) || first;
  const draw = () => {
    drawMiniChart(replay, bars.slice(0, n), { scale: 1e5, digits: 5, step: innerWidth < 800 ? 9 : 14, ahead: 0.14 });
    const [, o, h, l, c] = bars[n - 1];
    ohlc.className = `ohlc ${c >= o ? '' : 'fall'}`;
    ohlc.replaceChildren(
      ...Object.entries({ O: o, H: h, L: l, C: c }).map(([k, v]) => {
        const cell = document.createElement('span');
        const value = document.createElement('b');
        value.textContent = px(v);
        cell.append(`${k} `, value);
        return cell;
      }),
    );
  };
  whileVisible(replay, 900, () => {
    n = n < bars.length ? n + 1 : first;
    sessionStorage.setItem('mum', String(n));
    draw();
  });
  new ResizeObserver(draw).observe(replay);
  document.fonts.ready.then(draw);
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
