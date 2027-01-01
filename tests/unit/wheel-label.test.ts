// 扇區名稱寫不寫得下的判斷與名稱標籤位置（Issue #15；docs/design/README.md §8.5）。
// 驗收測試（tests/acceptance/unit/wheel-label.test.ts）只涵蓋驗算表與 labelsFit；這裡補起終點半徑與標籤位置。
import { expect, test } from 'vitest';
import { labelRadii, labelSpan, labelsFit, nextSector, sectorFontPx, tagCenter } from '../../src/shared/wheel-label';

// 測試用：容許浮點誤差
function close(actual: number, expected: number, digits = 6): void {
  expect(actual).toBeCloseTo(expected, digits);
}

test('sectorFontPx：N ≤ 12 看 D（440 起 16、其餘 14）、13–24 為 13、25 起不寫字', () => {
  expect([sectorFontPx(1, 480), sectorFontPx(12, 440), sectorFontPx(12, 439)]).toEqual([16, 16, 14]);
  expect([sectorFontPx(13, 240), sectorFontPx(24, 480)]).toEqual([13, 13]);
  expect([sectorFontPx(25, 480), sectorFontPx(99, 240)]).toEqual([null, null]);
});

test('labelRadii：起點取「中心軸半徑 + 8」與「扇區起點寬度至少 1.3 倍字級」較大者，終點是圓盤半徑扣指針深度與 6', () => {
  // D 480：R = 230、h = 32、p = 30 → r1 = 194
  // N 12、16px：0.65 × 16 ÷ sin(15°) = 40.18（大於 h + 8 = 40）
  const big = labelRadii(480, 12, 16);
  close(big.start, (0.65 * 16) / Math.sin(Math.PI / 12));
  expect(big.end).toBe(194);
  // N 3、16px：0.65 × 16 ÷ sin(60°) = 12.0，小於 h + 8 = 40，所以取 40
  expect(labelRadii(480, 3, 16).start).toBe(40);
  // D 400（中等級）：R = 190、h = 28、p = 22 → r1 = 162；N 12、14px → 起點 36（h + 8）
  expect(labelRadii(400, 12, 14)).toEqual({ start: 36, end: 162 });
  // D 280（小級）：R = 130、h = 22、p = 16 → r1 = 108
  expect(labelRadii(280, 3, 14).end).toBe(108);
});

test('labelSpan 就是終點減起點；N 越多、起點越外，可用長度越短', () => {
  const { start, end } = labelRadii(480, 24, 13);
  expect(labelSpan(480, 24, 13)).toBe(end - start);
  expect(labelSpan(480, 24, 13)).toBeLessThan(labelSpan(480, 13, 13));
});

test('labelsFit：剛好等於可用長度算寫得下，空清單也算', () => {
  expect(labelsFit([10, 20, 30], 30)).toBe(true);
  expect(labelsFit([10, 20, 30.01], 30)).toBe(false);
  expect(labelsFit([], 0)).toBe(true);
});

test('nextSector：Home／End 一定是第一個／最後一個，不論目前選到哪個或未選', () => {
  expect([nextSector('Home', null, 30), nextSector('Home', 12, 30), nextSector('End', null, 30), nextSector('End', 0, 30)]).toEqual([0, 0, 29, 29]);
});

test('nextSector：→／↓ 下一個、←／↑ 上一個；未選時 →／↓ 選第 1 個、←／↑ 選第 N 個（U-01）', () => {
  expect(['ArrowRight', 'ArrowDown'].map((key) => nextSector(key, 4, 30))).toEqual([5, 5]);
  expect(['ArrowLeft', 'ArrowUp'].map((key) => nextSector(key, 4, 30))).toEqual([3, 3]);
  expect(['ArrowRight', 'ArrowDown'].map((key) => nextSector(key, null, 30))).toEqual([0, 0]);
  expect(['ArrowLeft', 'ArrowUp'].map((key) => nextSector(key, null, 30))).toEqual([29, 29]);
});

test('nextSector：到頭循環（第 N 個按 → 回第 1 個，第 1 個按 ← 到第 N 個）', () => {
  expect(nextSector('ArrowRight', 29, 30)).toBe(0);
  expect(nextSector('ArrowDown', 29, 30)).toBe(0);
  expect(nextSector('ArrowLeft', 0, 30)).toBe(29);
  expect(nextSector('ArrowUp', 0, 30)).toBe(29);
});

test('nextSector：Enter、Space、Tab 與其他按鍵不是檢視用的按鍵（回 null，所以不會轉盤也不攔截 Tab）', () => {
  expect(['Enter', ' ', 'Tab', 'Escape', 'a', 'PageDown'].map((key) => nextSector(key, 3, 30))).toEqual([null, null, null, null, null, null]);
});

test('tagCenter：標籤中心在扇區中線上、距圓心 0.62R；圓盤轉動時跟著中線轉', () => {
  // D 480、N 30、第 8 格（中線 102°）、未旋轉；標籤 100×34
  const still = tagCenter(480, 30, 8, 0, { width: 100, height: 34 });
  close(Math.hypot(still.x - 240, still.y - 240), 0.62 * 230);
  close(still.x, 240 + 0.62 * 230 * Math.sin((102 * Math.PI) / 180));
  close(still.y, 240 - 0.62 * 230 * Math.cos((102 * Math.PI) / 180));
  // 圓盤轉了 258°：中線移到 102 + 258 = 360° → 正上方
  const turned = tagCenter(480, 30, 8, 258, { width: 100, height: 34 });
  close(turned.x, 240);
  close(turned.y, 240 - 0.62 * 230);
});

test('tagCenter：壓到中心軸（半徑 h + 4）就沿中線往外推，直到標籤不再碰到中心軸', () => {
  // D 240（R = 110、h = 22 → 淨空 26）、中線 90°、標籤 90×34：0.62R = 68.2，左緣 23.2 < 26 → 往外推到 71.2（左緣 26.2）
  const pushed = tagCenter(240, 2, 0, 0, { width: 90, height: 34 });
  // 推出去後右緣 = 120 + 71.2 + 45 = 236.2，超出留邊（240 − 8 − 45 = 187 為中心上限），所以再被限制在舞台內
  expect(pushed.x).toBe(187);
  expect(pushed.y).toBeCloseTo(120, 6);
  // 沒有壓到中心軸時維持 0.62R（D 480、中線 90°、標籤 100 寬：左緣 142.6 − 50 = 92.6 > 36）
  const free = tagCenter(480, 2, 0, 0, { width: 100, height: 34 });
  close(free.x, 240 + 0.62 * 230);
  close(free.y, 240);
});

test('tagCenter：整個標籤限制在轉盤舞台內（四邊各留 8px）', () => {
  const box = { width: 140, height: 56 };
  for (const d of [240, 280, 400, 480]) {
    for (let angle = 0; angle < 360; angle += 7) {
      // 用旋轉角把同一個扇區掃過一整圈
      const { x, y } = tagCenter(d, 30, 0, angle, box);
      expect(x - box.width / 2).toBeGreaterThanOrEqual(8 - 1e-9);
      expect(x + box.width / 2).toBeLessThanOrEqual(d - 8 + 1e-9);
      expect(y - box.height / 2).toBeGreaterThanOrEqual(8 - 1e-9);
      expect(y + box.height / 2).toBeLessThanOrEqual(d - 8 + 1e-9);
    }
  }
});

test('tagCenter：D 480 時不論哪個方向，標籤都不碰中心軸（淨空 h + 4 = 36）', () => {
  const box = { width: 140, height: 56 };
  for (let angle = 0; angle < 360; angle += 5) {
    const { x, y } = tagCenter(480, 30, 0, angle, box);
    const gapX = Math.max(Math.abs(x - 240) - box.width / 2, 0);
    const gapY = Math.max(Math.abs(y - 240) - box.height / 2, 0);
    expect(Math.hypot(gapX, gapY)).toBeGreaterThanOrEqual(36);
  }
});
