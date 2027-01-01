// QA 驗收測試：Issue #15 AC-5、AC-6（單元測試）
// 依據：Issue #15「規則或規格」（寫不寫得下的判斷、驗算表）與「驗收測試介面」；docs/design/README.md §8.5。
// 模組 `src/shared/wheel-label.ts` 的路徑與簽名是 Issue 定義的測試契約：
//   sectorFontPx(n, d): number | null；labelSpan(d, n, fontPx): number；labelsFit(widths, span): boolean。
//
// 說明：Issue 規則 2 的文字把「中心軸半徑 h」寫成「中心軸 64／56／44」，但驗算表的 r0 只有在 h 取「直徑的一半」
// （32／28／22）時才成立（例如 D 480、N 12：r0 = max(h + 8, 40.2) = 40.2 要求 h + 8 ≤ 40.2）。
// 本檔以驗算表為準，並在邊界案例裡用同一套規則（h = 中心軸直徑 ÷ 2）推導期望值；見 QA 回報的契約缺口。
import { expect, test } from 'vitest';
import { labelSpan, labelsFit, sectorFontPx } from '../../../src/shared/wheel-label';

// 驗算表允許 ±0.1 的誤差
function expectSpan(actual: number, expected: number): void {
  expect(Math.abs(actual - expected)).toBeLessThanOrEqual(0.1);
}

test('labelSpan 與 sectorFontPx 符合設計驗算表', () => {
  // --- AC-5：驗算表五組（D、N、字級 → L）---
  expectSpan(labelSpan(480, 12, 16), 153.8);
  expectSpan(labelSpan(480, 24, 13), 129.3);
  expectSpan(labelSpan(400, 12, 14), 126);
  expectSpan(labelSpan(280, 12, 14), 72.8);
  expectSpan(labelSpan(240, 12, 14), 52.8);

  // --- AC-5：sectorFontPx 的指定案例 ---
  expect(sectorFontPx(12, 480)).toBe(16);
  expect(sectorFontPx(12, 400)).toBe(14);
  expect(sectorFontPx(20, 480)).toBe(13);
  expect(sectorFontPx(25, 480)).toBeNull();

  // --- 規則 1 的邊界（Issue「規則或規格」1）---
  // N ≤ 12：D ≥ 440 用 16px，否則 14px
  expect(sectorFontPx(12, 440)).toBe(16);
  expect(sectorFontPx(12, 439)).toBe(14);
  expect(sectorFontPx(3, 480)).toBe(16);
  expect(sectorFontPx(3, 240)).toBe(14);
  // 13 ≤ N ≤ 24：一律 13px（與 D 無關）
  expect(sectorFontPx(13, 480)).toBe(13);
  expect(sectorFontPx(24, 480)).toBe(13);
  expect(sectorFontPx(24, 400)).toBe(13);
  expect(sectorFontPx(13, 240)).toBe(13);
  // N ≥ 25：一律不寫字（與 D 無關）
  expect(sectorFontPx(25, 400)).toBeNull();
  expect(sectorFontPx(26, 480)).toBeNull();
  expect(sectorFontPx(30, 480)).toBeNull();
  expect(sectorFontPx(100, 240)).toBeNull();

  // --- 規則 2、3 的三級尺寸邊界（依 Issue 規則推導，中心軸直徑 64／56／44、指針高 42／34／28）---
  // D 440（≥ 440 級）：R = 210、p = 30、r1 = 174；N 12、16px → r0 = max(40, 40.2) = 40.2 → L = 133.8
  expectSpan(labelSpan(440, 12, 16), 133.8);
  // D 439（320–440 級）：R = 209.5、p = 22、r1 = 181.5；N 12、14px → r0 = max(36, 35.2) = 36 → L = 145.5
  expectSpan(labelSpan(439, 12, 14), 145.5);
  // D 320（320–440 級）：R = 150、p = 22、r1 = 122；r0 = 36 → L = 86
  expectSpan(labelSpan(320, 12, 14), 86);
  // D 319（< 320 級）：R = 149.5、p = 16、r1 = 127.5；r0 = max(30, 35.2) = 35.2 → L = 92.3
  expectSpan(labelSpan(319, 12, 14), 92.3);
});

test('labelsFit 只要一個放不下就整個不寫字', () => {
  const span = 129.3;

  // --- AC-6：只有一個大於 L → false ---
  expect(labelsFit([104, 104, 130], span)).toBe(false);
  expect(labelsFit([130, 40, 40, 40], span)).toBe(false);
  expect(labelsFit([40, 40, 40, 129.31], span)).toBe(false);

  // --- AC-6：全部 ≤ L → true（含剛好等於 L）---
  expect(labelsFit([104, 52, 78], span)).toBe(true);
  expect(labelsFit([129.3, 129.3], span)).toBe(true);
  expect(labelsFit([0, 13], span)).toBe(true);
  expect(labelsFit([104], span)).toBe(true);

  // --- 同一組寬度，span 不同結果不同（寫不寫得下取決於當下的 L）---
  const widths = [70, 104, 26];
  expect(labelsFit(widths, 129.3)).toBe(true);
  expect(labelsFit(widths, 72.8)).toBe(false);
  expect(labelsFit(widths, 104)).toBe(true);
});
