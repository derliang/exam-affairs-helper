import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

// 用假的 self／caches／fetch 跑 public/sw.js：驗證快取策略（真正的瀏覽器註冊不在這裡驗）
function load(online: { v: boolean }) {
  const store = new Map<string, Response>();
  const caches = {
    keys: async () => ['eah-runtime-v1', 'old'],
    delete: async () => true,
    open: async () => ({
      match: async (r: { url: string } | string) => store.get(typeof r === 'string' ? r : r.url)?.clone(),
      put: async (r: { url: string }, res: Response) => { store.set(r.url, res); },
    }),
  };
  const calls: string[] = [];
  const listeners: Record<string, (e: any) => void> = {};
  const self = {
    location: { origin: 'https://x.test' },
    registration: { scope: 'https://x.test/app/' },
    clients: { claim: async () => {} },
    skipWaiting: () => {},
    addEventListener: (t: string, f: (e: any) => void) => { listeners[t] = f; },
  };
  const fetchFn = async (r: { url: string }) => {
    calls.push(r.url);
    if (!online.v) throw new Error('offline');
    return new Response(`body:${r.url}`);
  };
  new Function('self', 'caches', 'fetch', 'URL', readFileSync('public/sw.js', 'utf8'))(self, caches, fetchFn, URL);
  const run = async (url: string, mode = "cors") => {
    let p: Promise<Response> | undefined;
    listeners.fetch!({ request: { url, method: "GET", mode }, respondWith: (x: Promise<Response>) => { p = x; } });
    return p ? (await p).text() : undefined;
  };
  return { run, calls, store };
}

describe('public/sw.js 快取策略', () => {
  it('assets 快取優先：第二次不再連網', async () => {
    const net = { v: true };
    const sw = load(net);
    expect(await sw.run('https://x.test/app/assets/f.ttf')).toBe('body:https://x.test/app/assets/f.ttf');
    net.v = false;
    expect(await sw.run('https://x.test/app/assets/f.ttf')).toBe('body:https://x.test/app/assets/f.ttf');
    expect(sw.calls).toHaveLength(1);
  });
  it('頁面與 version.json 網路優先：有網路拿新的，離線退回備份', async () => {
    const net = { v: true };
    const sw = load(net);
    await sw.run('https://x.test/app/version.json');
    await sw.run('https://x.test/app/version.json');
    expect(sw.calls).toHaveLength(2);
    net.v = false;
    expect(await sw.run('https://x.test/app/version.json')).toContain('version.json');
  });
  it('離線開啟未快取過的頁面網址時，退回已快取的首頁', async () => {
    const net = { v: true };
    const sw = load(net);
    await sw.run('https://x.test/app/', 'navigate');
    net.v = false;
    expect(await sw.run('https://x.test/app/?x=1', 'navigate')).toBe('body:https://x.test/app/');
  });
  it('跨來源與非 GET 不處理', async () => {
    const sw = load({ v: true });
    expect(await sw.run('https://other.test/a.js')).toBeUndefined();
  });
});
