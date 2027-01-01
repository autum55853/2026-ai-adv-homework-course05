import { describe, expect, test } from 'vitest';
import { computeLayout } from '../../src/renderer/guide-layout';
import type { Box } from '../../src/renderer/guide-layout';

const DESKTOP = { width: 1280, height: 800 };
// 設計稿 07 的時段分頁（整列）
const TABS: Box = { left: 393, top: 50, width: 488, height: 44 };

describe('聚光區與遮罩', () => {
  test('聚光區是目標外擴 8px，四塊遮罩圍出它（上下橫跨整個視窗、左右夾在上下緣之間）', () => {
    const layout = computeLayout(TABS, DESKTOP, 220);
    expect(layout.spot).toEqual({ left: 385, top: 42, width: 504, height: 60 });
    expect(layout.masks).toEqual({
      top: { left: 0, top: 0, width: 1280, height: 42 },
      bottom: { left: 0, top: 102, width: 1280, height: 698 },
      left: { left: 0, top: 42, width: 385, height: 60 },
      right: { left: 889, top: 42, width: 391, height: 60 },
    });
  });

  test('小數座標向外取整：聚光區一定包住目標，遮罩面積加聚光區剛好等於視窗（不留縫、不重疊）', () => {
    const layout = computeLayout({ left: 10.4, top: 20.6, width: 100.3, height: 30.2 }, DESKTOP, 200);
    expect(layout.spot).toEqual({ left: 2, top: 12, width: 117, height: 47 });
    const area = (box: Box) => box.width * box.height;
    const { top, bottom, left, right } = layout.masks;
    expect(area(top) + area(bottom) + area(left) + area(right) + area(layout.spot)).toBe(DESKTOP.width * DESKTOP.height);
  });

  test('聚光區有一部分在視窗外：遮罩只畫在視窗內，不出現負的尺寸', () => {
    const layout = computeLayout({ left: -30, top: -20, width: 100, height: 40 }, { width: 1000, height: 600 }, 200);
    expect(layout.spot).toEqual({ left: -38, top: -28, width: 116, height: 56 });
    expect(layout.masks).toEqual({
      top: { left: 0, top: 0, width: 1000, height: 0 },
      bottom: { left: 0, top: 28, width: 1000, height: 572 },
      left: { left: 0, top: 0, width: 0, height: 28 },
      right: { left: 78, top: 0, width: 922, height: 28 },
    });
  });

  test('聚光區完全在視窗外（例如視窗縮得很小）：整個畫面都是遮罩，仍不出現負的尺寸', () => {
    const layout = computeLayout({ left: 2000, top: 1500, width: 50, height: 50 }, { width: 800, height: 600 }, 200);
    const boxes = Object.values(layout.masks);
    for (const box of boxes) {
      expect(box.width).toBeGreaterThanOrEqual(0);
      expect(box.height).toBeGreaterThanOrEqual(0);
    }
    expect(layout.masks.top).toEqual({ left: 0, top: 0, width: 800, height: 600 });
    expect(layout.masks.bottom.height).toBe(0);
  });
});

describe('說明卡的位置', () => {
  test('預設放在聚光區下方、間距 28px，箭頭指向目標中心（設計稿 07）', () => {
    const layout = computeLayout(TABS, DESKTOP, 220);
    expect(layout.card).toEqual({ left: 437, top: 130, width: 400, placement: 'below' });
    expect(layout.arrowLeft).toBe(200);
  });

  test('下方放不下、上方夠時放上方（設計稿 09 的轉盤按鈕）', () => {
    const layout = computeLayout({ left: 674, top: 662, width: 150, height: 90 }, DESKTOP, 232);
    expect(layout.spot).toEqual({ left: 666, top: 654, width: 166, height: 106 });
    expect(layout.card.placement).toBe('above');
    expect(layout.card.top).toBe(654 - 28 - 232);
  });

  test('目標靠右：說明卡貼著右邊距，箭頭仍指向目標中心（設計稿 08）', () => {
    const layout = computeLayout({ left: 1113, top: 152, width: 122, height: 44 }, DESKTOP, 208);
    expect(layout.card.left).toBe(DESKTOP.width - 16 - 400);
    expect(layout.arrowLeft).toBe(1113 + 61 - layout.card.left);
    expect(layout.card.placement).toBe('below');
  });

  test('箭頭離說明卡左右緣至少 28px，不落在圓角上', () => {
    const farLeft = computeLayout({ left: 0, top: 100, width: 20, height: 40 }, DESKTOP, 200);
    expect(farLeft.card.left).toBe(16);
    expect(farLeft.arrowLeft).toBe(28);
    const farRight = computeLayout({ left: 1260, top: 100, width: 20, height: 40 }, DESKTOP, 200);
    expect(farRight.arrowLeft).toBe(400 - 28);
  });

  test('視窗太窄：說明卡寬度縮到「視窗寬 − 2 × 16」', () => {
    const layout = computeLayout({ left: 100, top: 50, width: 120, height: 44 }, { width: 360, height: 640 }, 240);
    expect(layout.card.width).toBe(328);
    expect(layout.card.left).toBe(16);
  });

  test('上下都放不下：放在空間較大的一側，並夾在視窗內', () => {
    // 下方 78、上方 78（相等時選下方）；說明卡高 250 放不下，頂端夾到 300 − 16 − 250 = 34
    const layout = computeLayout({ left: 500, top: 130, width: 100, height: 40 }, { width: 1000, height: 300 }, 250);
    expect(layout.card.placement).toBe('below');
    expect(layout.card.top).toBe(34);
  });

  test('上方空間比較大時，兩邊都放不下仍選上方', () => {
    const layout = computeLayout({ left: 500, top: 200, width: 100, height: 40 }, { width: 1000, height: 300 }, 260);
    expect(layout.card.placement).toBe('above');
    expect(layout.card.top).toBe(16);
  });

  test('說明卡比視窗還高：頂端停在邊距，不出現負值', () => {
    const layout = computeLayout({ left: 500, top: 100, width: 100, height: 40 }, { width: 1000, height: 200 }, 400);
    expect(layout.card.top).toBe(16);
  });

  test('縮放視窗後依新的目標位置重算（同一函式，不帶任何舊狀態）', () => {
    const wide = computeLayout({ left: 1113, top: 152, width: 122, height: 44 }, DESKTOP, 208);
    const narrower = computeLayout({ left: 833, top: 152, width: 122, height: 44 }, { width: 1000, height: 640 }, 208);
    expect(narrower.card.left).toBeLessThan(wide.card.left);
    expect(narrower.card.left + narrower.card.width).toBeLessThanOrEqual(1000 - 16);
    expect(narrower.spot.left).toBe(825);
  });
});
