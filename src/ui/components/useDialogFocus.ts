/**
 * 對話框的焦點管理（Modal 與 Drawer 共用）：開啟時把焦點移進框內、Tab／Shift+Tab 只在框內循環、
 * 關閉後焦點回到開啟前的元素。鍵盤使用者不必 Tab 走過整頁背景才到得了框內的按鈕。
 */
import { useEffect, type MutableRef } from 'preact/hooks';

export const FOCUSABLE = 'a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])';

export function useDialogFocus(panel: MutableRef<HTMLElement | null>): void {
  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    const box = panel.current;
    // 框內已有元素取得焦點（例如 autoFocus 的輸入框）就不搶
    if (box && !box.contains(document.activeElement)) box.querySelector<HTMLElement>(FOCUSABLE)?.focus();
    const h = (e: KeyboardEvent) => {
      if (e.key !== 'Tab' || !panel.current) return;
      const els = Array.from(panel.current.querySelectorAll<HTMLElement>(FOCUSABLE));
      const first = els[0], last = els[els.length - 1];
      if (!first || !last) return;
      if (!panel.current.contains(document.activeElement)) { e.preventDefault(); first.focus(); return; }
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    };
    window.addEventListener('keydown', h);
    return () => { window.removeEventListener('keydown', h); if (opener?.isConnected) opener.focus?.(); };
  }, []);
}
