// 首次使用引導的版面計算（設計稿 07–09、docs/design/README.md §4.5、§8.3「首次使用引導」）：
// 給聚光目標的位置、視窗大小與說明卡高度，算出聚光區、四塊遮罩與說明卡的位置。
// 只做數學，不碰 DOM；量測在 OnboardingGuide，這裡才能用單元測試逐一驗證。

export interface Box {
  left: number;
  top: number;
  width: number;
  height: number;
}

export interface Viewport {
  width: number;
  height: number;
}

// 聚光區 = 目標外擴 8px（設計 §8.3）
export const SPOT_PADDING = 8;
// 聚光區到說明卡的距離（含箭頭），設計稿 07–09 約 28px
export const CARD_GAP = 28;
// 說明卡到視窗邊緣的最小距離
export const VIEW_MARGIN = 16;
// 桌面說明卡寬 400（設計稿 07、08）；視窗太窄時縮到「視窗寬 − 2 × 邊距」
export const CARD_WIDTH = 400;
// 箭頭中心離說明卡左右緣至少這麼遠，才不會落在圓角上
export const ARROW_INSET = 28;

export type Placement = 'below' | 'above';

export interface GuideLayout {
  // 聚光區：目標外擴後向外取整，四塊遮罩因此剛好相接、不留縫也不重疊
  spot: Box;
  masks: { top: Box; bottom: Box; left: Box; right: Box };
  card: { left: number; top: number; width: number; placement: Placement };
  // 箭頭中心離說明卡左緣的距離
  arrowLeft: number;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}

// 聚光區在視窗內的部分切成四塊遮罩（上、下、左、右）：上下兩塊橫跨整個視窗，左右兩塊夾在聚光區的上下緣之間。
function maskBoxes(spot: Box, viewport: Viewport): GuideLayout['masks'] {
  const top = clamp(spot.top, 0, viewport.height);
  const bottom = clamp(spot.top + spot.height, top, viewport.height);
  const left = clamp(spot.left, 0, viewport.width);
  const right = clamp(spot.left + spot.width, left, viewport.width);
  return {
    top: { left: 0, top: 0, width: viewport.width, height: top },
    bottom: { left: 0, top: bottom, width: viewport.width, height: viewport.height - bottom },
    left: { left: 0, top, width: left, height: bottom - top },
    right: { left: right, top, width: viewport.width - right, height: bottom - top },
  };
}

// target：聚光目標目前的位置（視窗座標）；cardHeight：說明卡目前的高度。
// 說明卡預設放在聚光區下方，下方空間不夠、上方比較夠時放上方；箭頭指向目標中心。
export function computeLayout(target: Box, viewport: Viewport, cardHeight: number): GuideLayout {
  const spotLeft = Math.floor(target.left - SPOT_PADDING);
  const spotTop = Math.floor(target.top - SPOT_PADDING);
  const spot: Box = {
    left: spotLeft,
    top: spotTop,
    width: Math.ceil(target.left + target.width + SPOT_PADDING) - spotLeft,
    height: Math.ceil(target.top + target.height + SPOT_PADDING) - spotTop,
  };

  const width = Math.min(CARD_WIDTH, viewport.width - 2 * VIEW_MARGIN);
  const targetCenter = target.left + target.width / 2;
  const left = clamp(targetCenter - width / 2, VIEW_MARGIN, viewport.width - VIEW_MARGIN - width);
  const arrowLeft = clamp(targetCenter - left, ARROW_INSET, width - ARROW_INSET);

  const spaceBelow = viewport.height - VIEW_MARGIN - (spot.top + spot.height + CARD_GAP);
  const spaceAbove = spot.top - CARD_GAP - VIEW_MARGIN;
  const placement: Placement = spaceBelow >= cardHeight || spaceBelow >= spaceAbove ? 'below' : 'above';
  const wantedTop = placement === 'below' ? spot.top + spot.height + CARD_GAP : spot.top - CARD_GAP - cardHeight;
  const top = clamp(wantedTop, VIEW_MARGIN, Math.max(VIEW_MARGIN, viewport.height - VIEW_MARGIN - cardHeight));

  return { spot, masks: maskBoxes(spot, viewport), card: { left, top, width, placement }, arrowLeft };
}
