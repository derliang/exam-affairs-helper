import { fontUrls } from './export/fontLoader';

/** 註冊 Service Worker（只在正式建置），並在閒置時把匯出字型先抓進快取，之後離線也能匯出 */
export function registerOffline(): void {
  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return;
  const sw = `${import.meta.env.BASE_URL}sw.js`;
  navigator.serviceWorker.register(sw).then(() => navigator.serviceWorker.ready).then(() => {
    const conn = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
    if (conn?.saveData) return; // 省流量模式：等真的匯出時才下載
    const warm = () => { for (const u of fontUrls) void fetch(u).catch(() => {}); };
    if ('requestIdleCallback' in window) window.requestIdleCallback(warm, { timeout: 15000 });
    else setTimeout(warm, 5000);
  }).catch(() => { /* 不支援或被擋：維持原本的線上行為 */ });
}
