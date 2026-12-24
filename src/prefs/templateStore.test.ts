import { beforeEach, describe, expect, it, vi } from 'vitest';

const KEY = 'backtest.drawTemplates.rect';
let local: Record<string, string>;
let server: Record<string, string>;
let down: boolean;
let focus: () => void;

beforeEach(() => {
  vi.resetModules();
  local = {};
  server = {};
  down = false;
  const proto = { getItem: (k: string) => local[k] ?? null, setItem: (k: string, v: string) => void (local[k] = v), removeItem: (k: string) => void delete local[k] };
  // Object.keys(localStorage) gerçek tarayıcıdaki gibi yalnızca kayıtlı anahtarları versin
  vi.stubGlobal('localStorage', new Proxy(proto, { ownKeys: () => Object.keys(local), getOwnPropertyDescriptor: (_, k) => (k in local ? { enumerable: true, configurable: true, value: local[k as string] } : undefined) }));
  vi.stubGlobal('window', { addEventListener: (_: string, f: () => void) => (focus = f) });
  vi.stubGlobal('fetch', async (url: string, o?: { method: string; body?: string }) => {
    if (down) return { ok: false, status: 500 };
    const key = url.split('/')[3];
    if (o?.method === 'PUT') server[key] = o.body!;
    else if (o?.method === 'DELETE') delete server[key];
    return { ok: true, json: async () => ({ ...server }) };
  });
});
const settle = () => new Promise((r) => setTimeout(r, 5));

describe('kişisel şablonların yeri', () => {
  it('yerel kullanımda tarayıcı', async () => {
    const { getTemplate, putTemplate } = await import('./templateStore');
    putTemplate(KEY, '[1]');
    expect([getTemplate(KEY), local[KEY], server]).toEqual(['[1]', '[1]', {}]);
    putTemplate(KEY, null);
    expect(getTemplate(KEY)).toBeNull();
  });

  it('hesapta sunucu; tarayıcıya yazılmaz, sekmeye dönünce diğer cihazdaki değişiklik gelir', async () => {
    const { getTemplate, putTemplate, loadAccountTemplates } = await import('./templateStore');
    await loadAccountTemplates(() => {});
    putTemplate(KEY, '[1]');
    expect(getTemplate(KEY)).toBe('[1]');
    await settle();
    expect([server[KEY], local[KEY]]).toEqual(['[1]', undefined]);
    server[KEY] = '[2]';
    focus();
    await settle();
    expect(getTemplate(KEY)).toBe('[2]');
  });

  it('tarayıcıdaki eski şablonlar bir kez taşınır, hesaptakinin üstüne yazılmaz', async () => {
    local = { [KEY]: '[1]', 'backtest.chartTemplates': '[2]', 'backtest.chartTheme': '{}' };
    server = { 'backtest.chartTemplates': '[9]' };
    await (await import('./templateStore')).loadAccountTemplates(() => {});
    await settle();
    expect(server).toEqual({ [KEY]: '[1]', 'backtest.chartTemplates': '[9]' });
    server = {}; // aynı tarayıcıda ikinci hesap
    vi.resetModules();
    const second = await import('./templateStore');
    await second.loadAccountTemplates(() => {});
    await settle();
    expect([server, second.getTemplate(KEY)]).toEqual([{}, null]);
  });

  it('kaydedilemezse haber verir', async () => {
    const { putTemplate, loadAccountTemplates } = await import('./templateStore');
    const failed = vi.fn();
    await loadAccountTemplates(failed);
    await settle();
    down = true;
    putTemplate(KEY, '[1]');
    await settle();
    expect(failed).toHaveBeenCalledOnce();
  });
});
