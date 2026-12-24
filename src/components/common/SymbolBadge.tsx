import type { ReactNode } from 'react';

/** Bayraklar 20x20 daire içinde sade çizim. */
const FLAGS: Record<string, ReactNode> = {
  EUR: (
    <>
      <path fill="#0a3fa8" d="M0 0h20v20H0z" />
      <circle cx="10" cy="10" r="5" fill="none" stroke="#ffd43b" strokeWidth="1.8" strokeDasharray="1.6 2.33" />
    </>
  ),
  USD: (
    <>
      <path fill="#f4f4f4" d="M0 0h20v20H0z" />
      <path stroke="#d8303f" strokeWidth="2.2" d="M0 1.5h20M0 6h20M0 10.5h20M0 15h20M0 19.5h20" />
      <path fill="#2b4fa8" d="M0 0h10v10H0z" />
    </>
  ),
  GBP: (
    <>
      <path fill="#1f3f94" d="M0 0h20v20H0z" />
      <path stroke="#fff" strokeWidth="4" d="m0 0 20 20M20 0 0 20" />
      <path stroke="#fff" strokeWidth="7" d="M10 0v20M0 10h20" />
      <path stroke="#d8303f" strokeWidth="3.6" d="M10 0v20M0 10h20" />
    </>
  ),
  JPY: (
    <>
      <path fill="#f4f4f4" d="M0 0h20v20H0z" />
      <circle cx="10" cy="10" r="5" fill="#d8303f" />
    </>
  ),
};
const MARKS: Record<string, [string, string]> = { US100: ['100', '#0a94b8'], US500: ['500', '#cf2a3a'], DXY: ['$', '#17805b'], XAUUSD: ['Au', '#a87400'], XAGUSD: ['Ag', '#74777f'] };

/** Paritenin yuvarlak simgesi: endeks ve metalde kısa ad, forexte iki ülke bayrağı. */
export function SymbolBadge({ id }: { id: string }) {
  const [text, color] = MARKS[id] ?? [];
  if (text)
    return (
      <span className="badge-sym" style={{ background: color }} aria-hidden>
        {text}
      </span>
    );
  return (
    <span className="badge-sym pair" aria-hidden>
      {[id.slice(3), id.slice(0, 3)].map((c) => (
        <svg key={c} viewBox="0 0 20 20">
          {FLAGS[c]}
        </svg>
      ))}
    </span>
  );
}
