import { expect, test, vi } from 'vitest';
import { labelFlipped, mixWithWhite, pickIndex, sectorCenterAngle, sectorColors, sectorPath, spinDelta, wheelMetrics } from '../../src/shared/wheel';

// pickIndex、spinDelta 的驗收測試在 tests/acceptance/unit/wheel.test.ts；這裡補驗收沒涵蓋的案例（區間邊界、呼叫次數、對齊的具體數值）與幾何、配色。

test('pickIndex：亂數剛好落在區間邊界時歸入下一個索引，只呼叫一次 random', () => {
  const random = vi.fn(() => 0.25);
  expect(pickIndex(4, random)).toBe(1); // [0.25, 0.5) 是第 1 個
  expect(random).toHaveBeenCalledTimes(1);
  expect(pickIndex(4, () => 0.249999)).toBe(0);
  expect(pickIndex(4, () => 0.5)).toBe(2);
  expect(pickIndex(4, () => 0.75)).toBe(3);
  expect(pickIndex(4, () => 0.999999)).toBe(3);
});

test('pickIndex：浮點誤差把 random × n 進位到 n 時仍不超出最後一個索引', () => {
  expect(pickIndex(3, () => 1)).toBe(2);
});

test.each([
  // [n, index, 目前角度, 預期總轉角]：結果扇區中心線要轉到 12 點，再加 5 整圈
  [3, 0, 300, 1800], // 第 0 格中心 60°，目前 300° 時 300 + 60 = 360，已經對準，只轉 5 圈
  [3, 0, -60, 1800], // 同一個位置的負角度
  [3, 0, 301, 2159], // 差 1°：需再轉 359°
  [3, 1, 0, 1980],
  [3, 0, 1980, 1920], // 累計旋轉之後仍以目前角度為起點
  [4, 3, 0, 1845], // 第 3 格中心 315°，需再轉 45°
])('spinDelta(%i, %i, %f) = %f', (n, index, currentDeg, expected) => {
  expect(spinDelta(n, index, currentDeg)).toBeCloseTo(expected, 9);
});

test('sectorCenterAngle：自 12 點順時針，第 k 格中心在 (k + 0.5) × 360 / N', () => {
  expect(sectorCenterAngle(3, 0)).toBe(60);
  expect(sectorCenterAngle(4, 3)).toBe(315);
  expect(sectorCenterAngle(12, 0)).toBe(15);
});

test('labelFlipped：中心線落在左半圈（180°–360°）才翻轉，正好 180° 不翻轉', () => {
  // n = 4 的中心線在 45°、135°、225°、315°
  expect([0, 1, 2, 3].map((index) => labelFlipped(4, index, 0))).toEqual([false, false, true, true]);
  // 圓盤順時針轉 90° 後，中心線移到 135°、225°、315°、45°
  expect([0, 1, 2, 3].map((index) => labelFlipped(4, index, 90))).toEqual([false, true, true, false]);
  // 累計角度（含負值與多圈）以 360° 為週期
  expect(labelFlipped(4, 0, 1800 + 360 * 7)).toBe(false);
  expect(labelFlipped(4, 2, -360)).toBe(true);
  // n = 1 的中心線在 180°：邊界不翻轉，多 0.001° 就翻轉
  expect(labelFlipped(1, 0, 0)).toBe(false);
  expect(labelFlipped(1, 0, 0.001)).toBe(true);
});

test('sectorColors：六色依序循環', () => {
  expect(sectorColors(3)).toEqual(['#FED7AA', '#FDE68A', '#BBF7D0']);
  expect(sectorColors(6)).toEqual(['#FED7AA', '#FDE68A', '#BBF7D0', '#BAE6FD', '#DDD6FE', '#FBCFE8']);
  expect(sectorColors(8).slice(6)).toEqual(['#FED7AA', '#FDE68A']);
  expect(sectorColors(12).slice(6)).toEqual(['#FED7AA', '#FDE68A', '#BBF7D0', '#BAE6FD', '#DDD6FE', '#FBCFE8']);
});

test('sectorColors：最後一格與第一格同色時改用 #FECACA（N = 7、13、19），其他數量不變', () => {
  for (const n of [7, 13, 19]) {
    const colors = sectorColors(n);
    expect(colors[n - 1]).toBe('#FECACA');
    expect(colors[0]).toBe('#FED7AA');
    expect(colors.slice(0, n - 1).includes('#FECACA')).toBe(false);
  }
  expect(sectorColors(12)[11]).toBe('#FBCFE8');
});

test('sectorColors：N 為 1 或 0 時不做同色檢查', () => {
  expect(sectorColors(1)).toEqual(['#FED7AA']);
  expect(sectorColors(0)).toEqual([]);
});

test.each([
  ['#FED7AA', '#FFEBD5'], // (254+255)/2 = 254.5 → 255；(215+255)/2 = 235；(170+255)/2 = 212.5 → 213
  ['#BBF7D0', '#DDFBE8'],
  ['#000000', '#808080'], // 127.5 → 128
  ['#FFFFFF', '#FFFFFF'],
])('mixWithWhite(%s) = %s（原色與白色 50% 混合）', (color, expected) => {
  expect(mixWithWhite(color)).toBe(expected);
});

test('sectorPath：圓心在原點，自 12 點順時針；座標四捨五入，不出現 -0 與浮點雜訊', () => {
  expect(sectorPath(4, 0, 100)).toBe('M 0 0 L 0 -100 A 100 100 0 0 1 100 0 Z');
  expect(sectorPath(4, 1, 100)).toBe('M 0 0 L 100 0 A 100 100 0 0 1 0 100 Z');
  expect(sectorPath(3, 0, 100)).toBe('M 0 0 L 0 -100 A 100 100 0 0 1 86.603 50 Z');
});

test('sectorPath：超過半圈的扇區使用大弧旗標', () => {
  expect(sectorPath(1, 0, 100)).toBe('M 0 0 L 0 -100 A 100 100 0 1 1 0 -100 Z');
});

test.each([
  [480, { discDiameter: 460, hubDiameter: 64, pointerWidth: 36, pointerHeight: 42, pointerDepth: 30 }],
  [440, { discDiameter: 420, hubDiameter: 64, pointerWidth: 36, pointerHeight: 42, pointerDepth: 30 }],
  [439, { discDiameter: 419, hubDiameter: 56, pointerWidth: 30, pointerHeight: 34, pointerDepth: 22 }],
  [320, { discDiameter: 300, hubDiameter: 56, pointerWidth: 30, pointerHeight: 34, pointerDepth: 22 }],
  [319, { discDiameter: 299, hubDiameter: 44, pointerWidth: 24, pointerHeight: 28, pointerDepth: 16 }],
  [240, { discDiameter: 220, hubDiameter: 44, pointerWidth: 24, pointerHeight: 28, pointerDepth: 16 }],
])('wheelMetrics(%i)：圓盤直徑 D − 20，中心軸與指針依 D 分三級', (d, expected) => {
  expect(wheelMetrics(d)).toEqual(expected);
});
