// 以 canvas 量文字寬度（Issue #15「寫不寫得下」的判斷；設計稿 §8.5 規則 4）。
// Canvas 只用來 measureText，不畫任何名稱（名稱一律是 DOM 文字節點，SEC-D #9）。

// 與 styles.css 的 --font-sans 相同，量出來的寬度才會等於畫面上實際排出來的寬度
export const FONT_FAMILY = "'Noto Sans TC Variable', 'Microsoft JhengHei UI', 'Microsoft JhengHei', sans-serif";

let context: CanvasRenderingContext2D | undefined;

export function measureTextWidth(text: string, fontPx: number, weight: number): number {
  // Electron（Chromium）一定取得到 2D context；第一次用到才建立，之後共用
  context ??= document.createElement('canvas').getContext('2d') as CanvasRenderingContext2D;
  context.font = `${weight} ${fontPx}px ${FONT_FAMILY}`;
  return context.measureText(text).width;
}
