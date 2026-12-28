// QA 驗收測試：Issue #11 AC-1、AC-3、AC-4、AC-5、AC-6、AC-7（AC-2 為單元測試，見 tests/acceptance/unit/period.test.ts）
// 依據：Issue #11「規則或規格」「錯誤與邊界情境」「驗收條件」「驗收測試」；
//       設計稿 docs/design/exports/01-main-idle.png、10-empty-after-onboarding.png、docs/design/README.md §3.1、§4.1。
//
// 假設（Issue 未明確定義，採最保守寫法；見 QA 回報的「契約缺口」）：
//  - 啟動方式：經 support/hunger-app.ts 的 launchApp(plan)（契約 §9），每個測試使用全新的暫存 userData 目錄。
//  - 「時段分頁」以 ARIA `tab` 角色定位（getByRole('tab')），以分頁上的可見文字（早餐／午餐／晚餐／宵夜）區分。
//  - 「選中」以 Issue 規定的外觀判斷：選中的分頁底色為 color-primary #C2410C（computed style rgb(194, 65, 12)）。
//    不依賴 aria-selected 或 class 名稱（Issue 沒有規定）。
//  - 計數徽章：分頁內「只含數字的文字」所在的元素；它或它的祖先（分頁以內）有底色即為徽章。
//    錯誤樣式 = 底色 #FEF2F2、文字色 #B91C1C、徽章內有 svg 圖示（Issue：「錯誤不可只靠顏色表意」）。
//    不比對圖示是哪一個（lucide-react 1.x 的 circle-alert 是 circle-exclamation-point 的別名，class 名稱不可靠）。
//  - 清單面板標題以可見文字「〇〇的餐點」、副標「N 個・依新增時間排序」、空狀態標題「這個時段還沒有餐點」定位
//    （文案取自 Issue 與設計稿 10）。
//  - 「餐點庫是空的」= 完成引導的設定檔＋`{ "version": 1, "meals": [] }` 種子（契約 §9.3，launchApp({ meals: [] })）。
//  - 時間以 Playwright `page.clock` 控制（Issue 與 docs 契約：renderer 以 `Date` 取得時間）。
import { expect, test } from '@playwright/test';
import type { Locator, Page } from '@playwright/test';
import { LABELS, closeApp, launchApp } from './support/hunger-app';
import type { Label } from './support/hunger-app';

// Issue 規定的顏色（docs/design/README.md §3.1）換算成瀏覽器 computed style 的格式
const SELECTED_BG = 'rgb(194, 65, 12)'; // color-primary #C2410C
const ERROR_BG = 'rgb(254, 242, 242)'; // color-error-bg #FEF2F2
const ERROR_FG = 'rgb(185, 28, 28)'; // color-error #B91C1C

// 與實作無關的判斷依據：直接照 Issue 的時間表（半開區間，以當天第幾分鐘表示）。
function expectedLabelAt(date: Date): Label {
  const minuteOfDay = date.getHours() * 60 + date.getMinutes();
  if (minuteOfDay >= 300 && minuteOfDay < 630) return '早餐'; // 05:00–10:29
  if (minuteOfDay >= 630 && minuteOfDay < 900) return '午餐'; // 10:30–14:59
  if (minuteOfDay >= 900 && minuteOfDay < 1260) return '晚餐'; // 15:00–20:59
  return '宵夜'; // 21:00–04:59
}

function tabOf(page: Page, label: Label): Locator {
  return page.getByRole('tab').filter({ hasText: label });
}

// 目前「選中」的分頁文字（依 Issue 規定的選中外觀：color-primary 底色）
async function selectedLabels(page: Page): Promise<string[]> {
  return page.getByRole('tab').evaluateAll(
    (tabs, selectedBg) =>
      tabs
        .filter((tab) => getComputedStyle(tab).backgroundColor === selectedBg)
        .map((tab) => (tab.textContent ?? '').trim().slice(0, 2)),
    SELECTED_BG,
  );
}

// 等到只有指定的分頁是選中狀態（輪詢：容許底色轉場與畫面更新的短暫時間）
async function expectSelected(page: Page, label: Label): Promise<void> {
  await expect.poll(() => selectedLabels(page), { message: `選中的分頁應只有「${label}」` }).toEqual([label]);
}

// 清單面板標題：只顯示目前時段的「〇〇的餐點」，其他三個時段的標題不會出現
async function expectPanelTitle(page: Page, label: Label): Promise<void> {
  await expect(page.getByText(`${label}的餐點`, { exact: true })).toBeVisible();
  for (const other of LABELS) {
    if (other !== label) await expect(page.getByText(`${other}的餐點`, { exact: true })).toHaveCount(0);
  }
}

interface BadgeInfo {
  text: string;
  background: string;
  color: string;
  iconCount: number;
}

// 讀取分頁上的計數徽章：數字文字所在元素、徽章底色、數字顏色、徽章內的圖示數量
async function inspectBadge(tab: Locator): Promise<BadgeInfo | null> {
  return tab.evaluate((tabEl) => {
    const ownText = (el: Element): string =>
      Array.from(el.childNodes)
        .filter((node) => node.nodeType === Node.TEXT_NODE)
        .map((node) => node.textContent ?? '')
        .join('')
        .trim();
    const numberEl = Array.from(tabEl.querySelectorAll('*')).find((el) => /^\d+$/.test(ownText(el)));
    if (!numberEl) return null;

    // 由數字元素往上找第一個有底色的元素（不含分頁本身）＝徽章
    let badge: Element = numberEl;
    let background = 'transparent';
    for (let cur: Element | null = numberEl; cur && cur !== tabEl; cur = cur.parentElement) {
      const bg = getComputedStyle(cur).backgroundColor;
      if (bg !== 'rgba(0, 0, 0, 0)' && bg !== 'transparent') {
        badge = cur;
        background = bg;
        break;
      }
    }
    return {
      text: ownText(numberEl),
      background,
      color: getComputedStyle(numberEl).color,
      iconCount: badge.querySelectorAll('svg').length,
    };
  });
}

// 在已開啟的視窗安裝假時鐘並重新載入（＝「開啟 App」，主畫面重新第一次顯示），回到指定的本地時間
async function reopenAt(page: Page, time: Date): Promise<void> {
  await page.clock.install({ time });
  await page.reload();
  await page.waitForLoadState('load');
}

test('只顯示早餐午餐晚餐宵夜四個分頁', async () => {
  const launched = await launchApp({ meals: [] });
  let cleanupError: unknown;
  try {
    const { page } = launched;
    const tabs = page.getByRole('tab');

    // 只會看到四個分頁
    await expect(tabs).toHaveCount(4);

    // 依「早餐、午餐、晚餐、宵夜」排列：DOM 順序與畫面由左至右的順序都要一致
    const boxes: { x: number; y: number }[] = [];
    for (const [index, label] of LABELS.entries()) {
      const tab = tabs.nth(index);
      await expect(tab).toBeVisible();
      await expect(tab).toHaveText(new RegExp(`^\\s*${label}`));
      const box = await tab.boundingBox();
      expect(box).not.toBeNull();
      boxes.push({ x: box!.x, y: box!.y });
    }
    for (let i = 1; i < boxes.length; i += 1) {
      expect(boxes[i].x).toBeGreaterThan(boxes[i - 1].x);
      // 1280×800 版面：四個分頁在同一列
      expect(Math.abs(boxes[i].y - boxes[0].y)).toBeLessThan(4);
    }
  } finally {
    cleanupError = await closeApp(launched);
  }
  if (cleanupError) throw cleanupError;
});

test('開啟時預選目前時間的時段', async () => {
  // 啟動「前」取一次時間（launchApp 會花幾秒等主畫面與彈窗）：預選發生在啟動過程中，剛好跨過時段邊界時，前後兩個結果都算對。
  const beforeLaunch = new Date();
  const launched = await launchApp({ meals: [] });
  let cleanupError: unknown;
  try {
    const { page } = launched;

    // --- 以目前電腦時間啟動（Issue AC-3）：被選中的分頁等於現在時間對應的時段 ---
    await expect(page.getByRole('tab')).toHaveCount(4);
    const afterLaunch = new Date();
    const acceptable = new Set<string>([expectedLabelAt(beforeLaunch), expectedLabelAt(afterLaunch)]);
    await expect.poll(async () => (await selectedLabels(page)).length, { message: '應有且只有一個選中的分頁' }).toBe(1);
    const [selected] = await selectedLabels(page);
    expect(acceptable.has(selected), `選中「${selected}」，預期 ${[...acceptable].join('或')}`).toBe(true);
    await expectPanelTitle(page, selected as Label);

    // --- 補強（同一條規則，以假時鐘涵蓋四個時段與所有邊界）：重新開啟後預選值要跟著時鐘走 ---
    // 時間點取自 AC-2，每個都在整分鐘，讓載入花幾秒也不會跨過下一個邊界。
    const cases: [number, number, Label][] = [
      [5, 0, '早餐'],
      [10, 29, '早餐'],
      [10, 30, '午餐'],
      [14, 59, '午餐'],
      [15, 0, '晚餐'],
      [20, 59, '晚餐'],
      [21, 0, '宵夜'],
      [4, 59, '宵夜'],
      [0, 0, '宵夜'],
    ];
    for (const [hour, minute, label] of cases) {
      const time = String(hour).padStart(2, '0') + ':' + String(minute).padStart(2, '0');
      await reopenAt(page, new Date(2026, 11, 23, hour, minute, 0));
      await expect(page.getByRole('tab'), `${time} 開啟`).toHaveCount(4);
      await expect.poll(() => selectedLabels(page), { message: `${time} 開啟應預選「${label}」` }).toEqual([label]);
      await expectPanelTitle(page, label);
    }
  } finally {
    cleanupError = await closeApp(launched);
  }
  if (cleanupError) throw cleanupError;
});

test('點擊與鍵盤都能切換時段', async () => {
  const launched = await launchApp({ meals: [] });
  let cleanupError: unknown;
  try {
    const { page } = launched;
    await expect(page.getByRole('tab')).toHaveCount(4);

    // --- 滑鼠：依打散的順序點過四個分頁（含目前預選的那個），每次只有被點的分頁選中，面板標題跟著改 ---
    for (const label of ['晚餐', '早餐', '宵夜', '午餐', '晚餐'] as const) {
      await tabOf(page, label).click();
      await expectSelected(page, label);
      await expectPanelTitle(page, label);
    }

    // --- 鍵盤：左右方向鍵移動、Enter／Space 選取 ---
    // 先以滑鼠回到早餐（焦點留在早餐分頁），再用鍵盤依序走到其他分頁。
    await tabOf(page, '早餐').click();
    await expectSelected(page, '早餐');
    await expect(tabOf(page, '早餐')).toBeFocused();

    // 方向鍵向右移動焦點到午餐，Enter 選取
    await page.keyboard.press('ArrowRight');
    await expect(tabOf(page, '午餐')).toBeFocused();
    await page.keyboard.press('Enter');
    await expectSelected(page, '午餐');
    await expectPanelTitle(page, '午餐');

    // 再向右到晚餐，Space 選取
    await page.keyboard.press('ArrowRight');
    await expect(tabOf(page, '晚餐')).toBeFocused();
    await page.keyboard.press('Space');
    await expectSelected(page, '晚餐');
    await expectPanelTitle(page, '晚餐');

    // 向右到宵夜，Enter 選取
    await page.keyboard.press('ArrowRight');
    await expect(tabOf(page, '宵夜')).toBeFocused();
    await page.keyboard.press('Enter');
    await expectSelected(page, '宵夜');
    await expectPanelTitle(page, '宵夜');

    // 向左兩次回到午餐（途經晚餐），Space 選取
    await page.keyboard.press('ArrowLeft');
    await expect(tabOf(page, '晚餐')).toBeFocused();
    await page.keyboard.press('ArrowLeft');
    await expect(tabOf(page, '午餐')).toBeFocused();
    await page.keyboard.press('Space');
    await expectSelected(page, '午餐');
    await expectPanelTitle(page, '午餐');
  } finally {
    cleanupError = await closeApp(launched);
  }
  if (cleanupError) throw cleanupError;
});

test('跨過時段邊界不自動切換', async () => {
  const launched = await launchApp({ meals: [] });
  let cleanupError: unknown;
  try {
    const { page } = launched;

    // 以 page.clock 在 14:50 安裝時鐘後重新載入（Issue「驗收測試」AC-5 的指定做法）
    await reopenAt(page, new Date(2026, 11, 23, 14, 50, 0));
    await expect(page.getByRole('tab')).toHaveCount(4);
    await expectSelected(page, '午餐');
    await expectPanelTitle(page, '午餐');

    // 確認 renderer 的時鐘真的在 14:50（避免假時鐘沒生效，整個測試變成空轉）
    const minuteBefore = await page.evaluate(() => {
      const now = new Date();
      return now.getHours() * 60 + now.getMinutes();
    });
    expect(minuteBefore).toBe(14 * 60 + 50);

    // 快轉 11 分鐘到 15:01，使用者沒有任何操作
    await page.clock.fastForward('11:00');
    const minuteAfter = await page.evaluate(() => {
      const now = new Date();
      return now.getHours() * 60 + now.getMinutes();
    });
    expect(minuteAfter).toBeGreaterThanOrEqual(15 * 60 + 1);
    expect(minuteAfter).toBeLessThan(15 * 60 + 4);

    // 負向斷言：給「若有自動切換就會發生」的計時器與畫面更新一點真實時間，再檢查仍停在午餐
    await page.waitForTimeout(1500);
    expect(await selectedLabels(page)).toEqual(['午餐']);
    await expectPanelTitle(page, '午餐');
  } finally {
    cleanupError = await closeApp(launched);
  }
  if (cleanupError) throw cleanupError;
});

test('空餐點庫時四個徽章皆為 0 且為錯誤樣式', async () => {
  const launched = await launchApp({ meals: [] });
  let cleanupError: unknown;
  try {
    const { page } = launched;
    await expect(page.getByRole('tab')).toHaveCount(4);

    // 空餐點庫種子（餐點庫是空的）：依序切到每個時段，每次都檢查四個分頁的徽章，
    // 確保選中與未選中的分頁都是「0 + 錯誤樣式」。
    for (const current of LABELS) {
      await tabOf(page, current).click();
      await expectSelected(page, current);

      for (const label of LABELS) {
        const tab = tabOf(page, label);
        await expect(tab).toBeVisible();
        const badge = await inspectBadge(tab);
        const where = `「${label}」分頁（目前選中：${current}）`;
        expect(badge, `${where}找不到數字徽章`).not.toBeNull();
        expect(badge!.text, `${where}的數字`).toBe('0');
        expect(badge!.background, `${where}的徽章底色應為 #FEF2F2`).toBe(ERROR_BG);
        expect(badge!.color, `${where}的數字顏色應為 #B91C1C`).toBe(ERROR_FG);
        // 錯誤不可只靠顏色表意：徽章內要有警示圖示
        expect(badge!.iconCount, `${where}的徽章內應有警示圖示`).toBeGreaterThanOrEqual(1);
      }

      // 清單面板：標題、「0 個・依新增時間排序」與空狀態（設計稿 10）
      await expectPanelTitle(page, current);
      await expect(page.getByText('0 個・依新增時間排序', { exact: true })).toBeVisible();
      await expect(page.getByText('這個時段還沒有餐點', { exact: true })).toBeVisible();
    }
  } finally {
    cleanupError = await closeApp(launched);
  }
  if (cleanupError) throw cleanupError;
});

// AC-7（U-02，契約 §7.2）：方向鍵只移動焦點、到頭循環，Enter 才選取。
// 種子讓四個時段都有 3 個餐點，避免不足彈窗打斷鍵盤操作（彈窗不是受測行為）。
test('分頁方向鍵到頭循環且只移動焦點', async () => {
  const launched = await launchApp({
    meals: [
      { name: '蛋餅', periods: LABELS },
      { name: '飯糰', periods: LABELS },
      { name: '三明治', periods: LABELS },
    ],
    tab: '午餐',
  });
  let cleanupError: unknown;
  try {
    const { page } = launched;
    await expectSelected(page, '午餐');
    await expect(tabOf(page, '午餐')).toHaveAttribute('aria-selected', 'true');

    // Given 選中的是「午餐」且焦點在「宵夜」分頁（午餐 → 晚餐 → 宵夜，方向鍵只移動焦點）
    await tabOf(page, '午餐').focus();
    await expect(tabOf(page, '午餐')).toBeFocused();
    await page.keyboard.press('ArrowRight');
    await expect(tabOf(page, '晚餐')).toBeFocused();
    await page.keyboard.press('ArrowRight');
    await expect(tabOf(page, '宵夜')).toBeFocused();
    await expectSelected(page, '午餐');

    // When 我按 → ，Then 焦點移到「早餐」分頁（到頭循環），選中的仍是「午餐」
    await page.keyboard.press('ArrowRight');
    await expect(tabOf(page, '早餐')).toBeFocused();
    await expectSelected(page, '午餐');
    await expect(tabOf(page, '午餐')).toHaveAttribute('aria-selected', 'true');
    await expect(tabOf(page, '早餐')).toHaveAttribute('aria-selected', 'false');
    await expectPanelTitle(page, '午餐');

    // When 我在「早餐」分頁按 ← ，Then 焦點移到「宵夜」分頁（到頭循環），選中的仍是「午餐」
    await page.keyboard.press('ArrowLeft');
    await expect(tabOf(page, '宵夜')).toBeFocused();
    await expectSelected(page, '午餐');
    await expect(tabOf(page, '宵夜')).toHaveAttribute('aria-selected', 'false');
    await expectPanelTitle(page, '午餐');

    // 負向斷言（契約 §8.4）：給「若方向鍵誤選取就會發生」的畫面更新一點時間，仍停在午餐
    await page.waitForTimeout(300);
    expect(await selectedLabels(page)).toEqual(['午餐']);

    // When 我按 Enter，Then「宵夜」變成選中
    await page.keyboard.press('Enter');
    await expectSelected(page, '宵夜');
    await expect(tabOf(page, '宵夜')).toHaveAttribute('aria-selected', 'true');
    await expect(tabOf(page, '午餐')).toHaveAttribute('aria-selected', 'false');
    await expectPanelTitle(page, '宵夜');
  } finally {
    cleanupError = await closeApp(launched);
  }
  if (cleanupError) throw cleanupError;
});
