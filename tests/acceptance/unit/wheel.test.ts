// QA 驗收測試：Issue #13 AC-5、AC-12
// 依據：Issue #13「驗收測試介面」（src/shared/wheel.ts 的 pickIndex、spinDelta 簽名與語意）與「驗收條件」。
//
// 假設：
//  - 單元測試框架為 Vitest（沿用 #10）。
//  - 「每個整數對應的 random 區間長度皆為 1/n」：第 k 個索引對應 random ∈ [k/n, (k+1)/n)。
//    測試只取各區間「內部」的點與等分格的中點，不取剛好落在邊界 k/n 的值：
//    浮點數的 (k/n) * n 可能略小於 k（例如 n = 49、k = 1），邊界上的值屬於測量上的零測度點，不屬於規格。
//  - 扇區幾何：圓盤旋轉角為 0 時，第 i 格（0 起算）佔順時針自 12 點起 [i*360/n, (i+1)*360/n)，
//    中心線在 (i + 0.5) * 360/n。圓盤順時針多轉 θ 度後，該中心線位於 (i + 0.5) * 360/n + θ；
//    對準 12 點指針表示它等於 0（mod 360），所以 (currentDeg + D) mod 360 應等於 (-(index + 0.5) * 360/n) mod 360。
//  - spinDelta 對 currentDeg 沒有範圍限制（Issue：任意目前角度，含累計旋轉後的大值、負值與小數）。
import { expect, test } from 'vitest';
import { pickIndex, spinDelta } from '../../../src/shared/wheel';

// 浮點誤差容許（度）：D 約 2000，雙精度有效位數遠小於此值
const ANGLE_TOLERANCE = 1e-6;

function mod360(value: number): number {
  return ((value % 360) + 360) % 360;
}

// 兩個角度在圓上的最短距離（度）
function circularDistance(a: number, b: number): number {
  const diff = Math.abs(mod360(a) - mod360(b));
  return Math.min(diff, 360 - diff);
}

// 第 index 格中心線要轉到 12 點，圓盤相對目前位置需轉到的角度（mod 360）
function targetAngle(n: number, index: number): number {
  return mod360(-((index + 0.5) * 360) / n);
}

// 可重現的偽亂數（LCG），讓「任意」目前角度的取樣固定、失敗時可重現
function makeRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

test('pickIndex 每個索引機率為 1/N', () => {
  const lastBelowOne = 1 - Number.EPSILON / 2; // 小於 1 的最大雙精度數
  const insideMargin = 1e-6;

  for (let n = 3; n <= 50; n++) {
    // (1) 每個索引對應的 random 區間「內部」都回傳該索引，結果永遠是 0 到 n−1 的整數
    for (let k = 0; k < n; k++) {
      for (const random of [(k + insideMargin) / n, (k + 0.5) / n, (k + 1 - insideMargin) / n]) {
        const index = pickIndex(n, () => random);
        expect(Number.isInteger(index), `n=${n} random=${random}`).toBe(true);
        expect(index, `n=${n} random=${random}`).toBe(k);
      }
    }

    // (2) random 的兩端：0 → 第一個、最接近 1 的值 → 最後一個
    expect(pickIndex(n, () => 0), `n=${n} random=0`).toBe(0);
    expect(pickIndex(n, () => lastBelowOne), `n=${n} random=${lastBelowOne}`).toBe(n - 1);

    // (3) 均勻分布的亂數來源：把 [0, 1) 切成 n × 1000 等分、取每格中點餵給 pickIndex，
    //     每個索引剛好被選中 1000 次（= 區間長度皆為 1/n，沒有任何索引偏多或偏少）
    const samplesPerIndex = 1000;
    const total = n * samplesPerIndex;
    const counts = new Array<number>(n).fill(0);
    const invalid: string[] = []; // 迴圈內不逐筆 expect（百萬次斷言太慢），收集異常後一次斷言
    for (let i = 0; i < total; i++) {
      const random = (i + 0.5) / total;
      const index = pickIndex(n, () => random);
      if (Number.isInteger(index) && index >= 0 && index < n) counts[index]++;
      else if (invalid.length < 5) invalid.push(`random=${random} → ${index}`);
    }
    expect(invalid, `n=${n} 超出 0 到 n−1 的結果`).toEqual([]);
    expect(counts, `n=${n} 每個索引被選中的次數`).toEqual(new Array<number>(n).fill(samplesPerIndex));
  }

  // (4) 隨機取樣：n 固定為 12 時，結果永遠在 0 到 11（不超出、不為小數、不為負）
  const random = makeRandom(13);
  for (let i = 0; i < 5000; i++) {
    const index = pickIndex(12, random);
    expect(Number.isInteger(index) && index >= 0 && index <= 11, `第 ${i} 次 → ${index}`).toBe(true);
  }
});

test('spinDelta 總轉角介於 1800 與 2160 並對準扇區中心', () => {
  // (0) 具體數值：n = 3，目前角度 0（圓盤未轉過）
  //     第 0 格中心 60°（需再轉 300°）、第 1 格 180°（需再轉 180°）、第 2 格 300°（需再轉 60°）
  expect(spinDelta(3, 0, 0)).toBeCloseTo(1800 + 300, 6);
  expect(spinDelta(3, 1, 0)).toBeCloseTo(1800 + 180, 6);
  expect(spinDelta(3, 2, 0)).toBeCloseTo(1800 + 60, 6);
  //     n = 4：第 0 格中心 45°（需再轉 315°）
  expect(spinDelta(4, 0, 0)).toBeCloseTo(1800 + 315, 6);

  const currentDegrees = [0, 10, 45.5, 90, 180, 359.999, 360, 720.25, 1800, 2160, 12345.678, -1, -90, -725.5, -98765.4321];
  const random = makeRandom(2012);
  for (let i = 0; i < 12; i++) currentDegrees.push((random() - 0.5) * 20000);

  for (let n = 3; n <= 50; n++) {
    for (let index = 0; index < n; index++) {
      const target = targetAngle(n, index);
      const cases = [...currentDegrees];
      // 邊界：目前角度剛好已經對準（需再轉 0° → D = 1800）、剛好差一點點（需再轉接近 360° → D 接近 2160）
      cases.push(target, target + 1e-3, target - 1e-3 + 360);

      for (const currentDeg of cases) {
        const label = `n=${n} index=${index} currentDeg=${currentDeg}`;
        const total = spinDelta(n, index, currentDeg);

        // 總轉角介於 1800（含）與 2160（不含）
        expect(total, label).toBeGreaterThanOrEqual(1800);
        expect(total, label).toBeLessThan(2160);

        // 轉完後第 index 格的中心線對準 12 點
        const finalPosition = currentDeg + total;
        expect(circularDistance(finalPosition, target), `${label} 轉完位置 ${finalPosition}`).toBeLessThan(ANGLE_TOLERANCE);
      }
    }
  }
});
