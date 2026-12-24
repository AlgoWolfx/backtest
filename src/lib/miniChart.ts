// Küçük mum grafiği (canvas): giriş/kayıt sayfaları ve oturumlar ekranındaki "kaldığın mum".
// Çizginin sağı henüz açılmamış taraftır; oraya hiçbir zaman mum çizilmez.

import { toNyLocal } from '../../shared/nytime.js';
import { MONTHS, pad } from './format';

/** [zaman (UTC sn), açılış, yüksek, düşük, kapanış]; fiyatlar `scale` ile çarpılmış tam sayı */
export type MiniBar = number[];

const AXIS_W = 66;
const AXIS_H = 28;
const STEPS = [900, 1800, 3600, 7200, 14400, 28800, 86400, 7 * 86400, 30 * 86400];

/** Eksende okunur aralık: 1, 2, 2.5 veya 5'in katı. */
export function niceStep(range: number, count: number): number {
  const raw = range / count;
  const pow = 10 ** Math.floor(Math.log10(raw));
  return [1, 2, 2.5, 5, 10].map((m) => m * pow).find((s) => s >= raw)!;
}

export function drawMiniChart(canvas: HTMLCanvasElement, all: MiniBar[], opt: { scale: number; digits: number; step: number; ahead: number }) {
  const dpr = devicePixelRatio || 1;
  const w = canvas.clientWidth;
  const h = canvas.clientHeight;
  if (w < AXIS_W * 2 || h < AXIS_H * 2 || !all.length) return;
  canvas.width = Math.round(w * dpr);
  canvas.height = Math.round(h * dpr);
  const ctx = canvas.getContext('2d')!;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const right = w - AXIS_W;
  const bottom = h - AXIS_H;
  const line = Math.round(right * (1 - opt.ahead));
  const bars = all.slice(-Math.ceil(line / opt.step));
  let hi = Math.max(...bars.map((b) => b[2]));
  let lo = Math.min(...bars.map((b) => b[3]));
  const room = (hi - lo || opt.scale / 1000) * 0.1;
  hi += room;
  lo -= room;
  const y = (v: number) => ((hi - v) / (hi - lo)) * bottom;
  const x = (i: number) => Math.round(line - (bars.length - i) * opt.step + opt.step / 2);
  const text = (s: string, tx: number, ty: number, color = '#a1a4a9') => {
    ctx.fillStyle = color;
    ctx.fillText(s, tx, ty);
  };
  ctx.font = `12px ${getComputedStyle(canvas).fontFamily}`;
  ctx.textBaseline = 'middle';

  ctx.fillStyle = 'rgb(255 255 255 / 0.035)';
  ctx.fillRect(line, 0, right - line, bottom);

  const body = Math.max(1, Math.round(opt.step * 0.66));
  bars.forEach(([, o, hh, l, c], i) => {
    ctx.fillStyle = c >= o ? '#089981' : '#f23645';
    ctx.fillRect(x(i), y(hh), 1, Math.max(1, y(l) - y(hh)));
    ctx.fillRect(x(i) - Math.floor(body / 2), y(Math.max(o, c)), body, Math.max(1, Math.abs(y(o) - y(c))));
  });

  ctx.fillStyle = '#2a2c30';
  ctx.fillRect(right, 0, 1, bottom);
  ctx.fillRect(0, bottom, w, 1);

  const last = bars[bars.length - 1];
  const priceY = y(last[4]);
  const grid = niceStep(hi - lo, Math.max(2, Math.round(bottom / 64)));
  for (let v = Math.ceil(lo / grid) * grid; v < hi; v += grid) {
    const ty = y(v);
    if (Math.abs(ty - priceY) > 18 && ty > 10 && ty < bottom - 8) text((v / opt.scale).toFixed(opt.digits), right + 8, ty);
  }

  // Zaman ekseni (NY): her aralığın ilk mumunda saat, gün değişiminde tarih
  const gap = Math.min(...bars.slice(1).map((b, i) => b[0] - bars[i][0]), 86400) || 60;
  const every = STEPS.find((s) => (s / gap) * opt.step >= 76) ?? STEPS[STEPS.length - 1];
  ctx.textAlign = 'center';
  let lastX = -Infinity;
  bars.forEach(([t], i) => {
    if (!i) return;
    const now = toNyLocal(t);
    const before = toNyLocal(bars[i - 1][0]);
    if (Math.floor(now / every) === Math.floor(before / every) || x(i) < 24 || x(i) - lastX < 56) return;
    lastX = x(i);
    const d = new Date(now * 1000);
    const newDay = Math.floor(now / 86400) !== Math.floor(before / 86400);
    text(newDay ? `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]}` : `${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}`, x(i), bottom + AXIS_H / 2);
  });
  ctx.textAlign = 'left';

  const tone = last[4] >= last[1] ? '#089981' : '#f23645';
  ctx.fillStyle = tone;
  for (let i = 0; i < right; i += 5) ctx.fillRect(i, Math.round(priceY), 2, 1);
  ctx.fillStyle = '#a1a4a9';
  ctx.fillRect(line, 0, 1, bottom);
  ctx.fillStyle = last[4] >= last[1] ? '#067a67' : '#cc3340';
  ctx.beginPath();
  ctx.roundRect(right + 2, priceY - 10, AXIS_W - 4, 20, 4);
  ctx.fill();
  text((last[4] / opt.scale).toFixed(opt.digits), right + 8, priceY + 0.5, '#fff');
}
