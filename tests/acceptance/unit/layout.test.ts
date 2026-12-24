// QA 驗收測試：Issue #27 AC-5（單元測試）
// 依據：Issue #27「規則或規格」（斷點與版面、窄版主畫面的轉盤直徑公式）與「驗收測試介面」；docs/design/README.md §8.3。
// 模組 `src/shared/layout.ts` 的路徑與簽名是 Issue 定義的測試契約：
//   layoutMode(contentWidth: number): 'wide' | 'medium' | 'narrow'
//   narrowWheelDiameter(contentWidth: number, contentHeight: number, noticeBar: boolean): number
//
// 公式（Issue「窄版主畫面」）：D = clamp(240, min(內容欄寬 − 32, 內容區高 − 288 − 提示列高), 400)；
//   內容欄寬 = min(contentWidth − 32, 640)；提示列高只在 noticeBar 為 true 時計入，為 60 ＋ 間距 12 ＝ 72。
// 額外的邊界案例（上下限、寬度主導、高度主導、提示列單調性）都用同一套公式推導，不是新規格。
import { expect, test } from 'vitest';
import { layoutMode, narrowWheelDiameter } from '../../../src/shared/layout';

test('layoutMode 與 narrowWheelDiameter 符合設計斷點與公式', () => {
  // --- AC-5：指定案例（外框 480×600 → 內容區 480×568）---
  expect(narrowWheelDiameter(480, 568, false)).toBe(280);
  expect(narrowWheelDiameter(480, 568, true)).toBe(240);

  // --- AC-5：layoutMode 於 959、960、1179、1180 ---
  expect(layoutMode(959)).toBe('narrow');
  expect(layoutMode(960)).toBe('medium');
  expect(layoutMode(1179)).toBe('medium');
  expect(layoutMode(1180)).toBe('wide');

  // --- layoutMode：斷點之外的代表值 ---
  expect(layoutMode(480)).toBe('narrow');
  expect(layoutMode(0)).toBe('narrow');
  expect(layoutMode(1024)).toBe('medium');
  expect(layoutMode(1100)).toBe('medium');
  expect(layoutMode(1280)).toBe('wide');
  expect(layoutMode(2560)).toBe('wide');

  // --- narrowWheelDiameter：下限 240（提示列使高度項只剩 208 → 夾到 240）---
  expect(narrowWheelDiameter(480, 500, false)).toBe(240); // 高度項 212
  expect(narrowWheelDiameter(480, 300, false)).toBe(240); // 高度項 12
  expect(narrowWheelDiameter(480, 300, true)).toBe(240);

  // --- 上限 400（寬度項 608、高度項 412 都超過）---
  expect(narrowWheelDiameter(700, 700, false)).toBe(400);
  expect(narrowWheelDiameter(959, 1200, false)).toBe(400);
  expect(narrowWheelDiameter(959, 1200, true)).toBe(400);

  // --- 高度主導（寬度項較大，未碰到上下限）---
  expect(narrowWheelDiameter(700, 650, false)).toBe(362); // min(608, 362)
  expect(narrowWheelDiameter(700, 650, true)).toBe(290); // min(608, 650 − 288 − 72 = 290)
  expect(narrowWheelDiameter(480, 620, false)).toBe(332); // min(416, 332)

  // --- 寬度主導（內容欄寬 − 32）---
  expect(narrowWheelDiameter(450, 2000, false)).toBe(386); // 欄寬 418 → 386
  expect(narrowWheelDiameter(420, 2000, false)).toBe(356); // 欄寬 388 → 356
  expect(narrowWheelDiameter(420, 2000, true)).toBe(356); // 提示列只影響高度項

  // --- 提示列只會讓轉盤變小或不變，不會變大 ---
  for (const [width, height] of [
    [480, 568],
    [480, 700],
    [700, 650],
    [959, 800],
    [959, 1200],
  ] as const) {
    const without = narrowWheelDiameter(width, height, false);
    const withBar = narrowWheelDiameter(width, height, true);
    expect(withBar, `內容區 ${width}×${height}：有提示列的 D 不應大於沒有提示列的 D`).toBeLessThanOrEqual(without);
    expect(without, `內容區 ${width}×${height}：D 不低於 240`).toBeGreaterThanOrEqual(240);
    expect(without, `內容區 ${width}×${height}：D 不高於 400`).toBeLessThanOrEqual(400);
    expect(withBar, `內容區 ${width}×${height}（提示列）：D 不低於 240`).toBeGreaterThanOrEqual(240);
    expect(withBar, `內容區 ${width}×${height}（提示列）：D 不高於 400`).toBeLessThanOrEqual(400);
  }
});
