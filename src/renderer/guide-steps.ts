import type { Box } from './guide-layout';

// 首次使用引導的三步內容（Issue #21「三步聚光燈」逐字；設計稿 07–09）與聚光目標的定位。
// 窄版的目標與內文切換屬 #28，本檔只有桌面版面。

export type GuideTarget = 'periods' | 'add' | 'spin';

export interface GuideStep {
  title: string;
  body: string;
  target: GuideTarget;
}

export const GUIDE_STEPS: readonly GuideStep[] = [
  {
    title: '先選時段',
    body: 'Hunger 開啟時會依電腦時間自動選好時段（例如 12:00 會停在「午餐」），你也可以隨時點這裡切換。數字是該時段目前的餐點數。',
    target: 'periods',
  },
  {
    title: '新增餐點',
    body: '每個時段至少要 3 個餐點才能轉盤。按「新增餐點」輸入名稱（最多 8 個字）並勾選適合的時段；同一個餐點可以勾好幾個時段，不用重複輸入。',
    target: 'add',
  },
  {
    title: '轉盤決定',
    body: '補滿 3 個餐點後，按結果區右邊的「轉盤！」，Hunger 會隨機選出一個。點結果的左半邊，就會用瀏覽器開啟 Google Maps 搜尋這個餐點。之後可從右上角「操作引導」再看一次。',
    target: 'spin',
  },
];

// 各目標在畫面上的元素。沿用主畫面既有的結構與 class，不在其他元件上另加標記（減少與清單、結果區等元件的耦合）：
// 時段分頁整列、清單標題的「新增餐點」、結果區的轉盤按鈕（不足 3 個時連同它下方的原因文字一起聚光，設計稿 09）。
const TARGET_SELECTORS: Readonly<Record<GuideTarget, string>> = {
  periods: '[role="tablist"]',
  add: '[data-testid="meal-list-panel"] .meal-panel-header button',
  spin: '.spin-button',
};

function boxOf(element: Element): Box {
  const rect = element.getBoundingClientRect();
  return { left: rect.left, top: rect.top, width: rect.width, height: rect.height };
}

function union(a: Box, b: Box): Box {
  const left = Math.min(a.left, b.left);
  const top = Math.min(a.top, b.top);
  return {
    left,
    top,
    width: Math.max(a.left + a.width, b.left + b.width) - left,
    height: Math.max(a.top + a.height, b.top + b.height) - top,
  };
}

export interface LocatedTarget {
  // 要捲到畫面中央的元素
  element: HTMLElement;
  // 目前的位置（視窗座標）
  box: () => Box;
}

// 引導只在主畫面顯示，這時三個目標一定都在文件裡。
export function locateTarget(target: GuideTarget): LocatedTarget {
  const element = document.querySelector<HTMLElement>(TARGET_SELECTORS[target]) as HTMLElement;
  return {
    element,
    box: () => {
      const own = boxOf(element);
      const reasonId = element.getAttribute('aria-describedby');
      const reason = reasonId === null ? null : document.getElementById(reasonId);
      return reason === null ? own : union(own, boxOf(reason));
    },
  };
}
