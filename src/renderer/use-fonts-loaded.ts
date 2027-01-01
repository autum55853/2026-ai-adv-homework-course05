import { useEffect, useState } from 'react';
import { FONT_FAMILY } from './text-measure';

// 確保 text 用到的字（Noto Sans TC 的 unicode-range 分片）已載入，載完後重繪一次，讓寬度以真正的字型重量（設計稿 §8.5 規則 5）。
// canvas 的 measureText 不會觸發字型下載，所以要主動 document.fonts.load；沒載到之前量到的是備用字型的寬度。
// 載入失敗就維持目前量到的寬度，不影響畫面。
export function useFontsLoaded(text: string): void {
  const [, setLoaded] = useState(0);
  useEffect(() => {
    let active = true;
    document.fonts
      .load(`500 16px ${FONT_FAMILY}`, text)
      .then(() => {
        if (active) setLoaded((count) => count + 1);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [text]);
}
