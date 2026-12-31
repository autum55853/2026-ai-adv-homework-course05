import { useEffect } from 'react';
import type { RefObject } from 'react';

const FOCUSABLE = 'button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex]:not([tabindex="-1"])';

// 對話框共用的鍵盤行為（設計 §4.10、契約 §7.1.3）：Esc 等同取消（或「稍後再說」），
// 對話框開啟期間焦點限制在框內（Tab 在最後一個與第一個之間循環）。
// 用 document 層級監聽，焦點掉到 body 時也攔得到。輸入法組字中的 Esc 只用來取消組字，不關閉對話框。
export function useDialogKeys(dialogRef: RefObject<HTMLElement | null>, onClose: () => void): void {
  useEffect(() => {
    // 監聽只在對話框掛載期間存在，這時 ref 一定已指向對話框
    const dialog = dialogRef.current as HTMLElement;
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        if (event.isComposing) return;
        event.preventDefault();
        onClose();
        return;
      }
      if (event.key !== 'Tab') return;
      const items = Array.from(dialog.querySelectorAll<HTMLElement>(FOCUSABLE));
      const first = items[0];
      const last = items[items.length - 1];
      const inside = dialog.contains(document.activeElement);
      if (event.shiftKey ? !inside || document.activeElement === first : !inside || document.activeElement === last) {
        event.preventDefault();
        (event.shiftKey ? last : first).focus();
      }
    }
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [dialogRef, onClose]);
}
