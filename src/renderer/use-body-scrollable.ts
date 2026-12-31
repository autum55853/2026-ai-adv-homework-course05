import { useLayoutEffect, useState } from 'react';
import type { RefObject } from 'react';

// 對話框中間內容是否放不下（需要垂直捲動）：可捲動時，底部按鈕列上方加 1px 分隔線（設計稿 §8.3「對話框」）。
// 每次 render 後與視窗大小改變時重新量；數值沒變時 setState 不會造成多餘的 render。
export function useBodyScrollable(bodyRef: RefObject<HTMLElement | null>): boolean {
  const [scrollable, setScrollable] = useState(false);
  useLayoutEffect(() => {
    // 對話框掛載之後 ref 一定已指向內容區
    const body = bodyRef.current as HTMLElement;
    function measure() {
      setScrollable(body.scrollHeight > body.clientHeight);
    }
    measure();
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  });
  return scrollable;
}
