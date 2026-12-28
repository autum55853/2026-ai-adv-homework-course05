// QA 驗收測試：Issue #21 AC-1 至 AC-15（十五條都是 integration，沒有單元測試；AC-3 另有手動步驟「3 分鐘內看到轉盤結果」，由 Amber 驗收；AC-10 至 AC-14 原為「額外」測試，AC-15 於契約批次 qa-sync 補寫）
// 依據：Issue #21「規則或規格」「錯誤與邊界情境」「驗收條件」「驗收測試」；
//       設計稿 docs/design/exports/07、08、09、10 與 docs/design/README.md §4.4 例外、§4.5、§8.6；PRD v0.8.1 §7「資料安全」、US-06 AC6、US-07 AC12／AC13、US-08 AC3。
//
// 額外測試（Issue 驗收測試欄沒列，但「規則或規格」或「錯誤與邊界情境」表有寫；之後由 Spec 補進驗收欄，名稱已照 Issue 命名風格取好）：
//   - 中途關閉不記錄完成下次開啟再顯示            （規則：「引導中途關閉 App 不記錄」；表：「中途關閉」）
//   - Esc 結束引導也記為已完成                    （規則：「按「略過引導」、Esc 或「開始新增餐點」都記為已完成」）
//   - 引導結束後不為目前時段跳窗且切到其他時段仍跳窗（規則與表：「引導結束後的目前時段」「引導結束後切到其他時段」）
//   - 聚光處不被遮罩其餘畫面被遮罩                （規則：「遮罩 #1C1917 55%，聚光處不被遮罩」；設計稿 07–09）
//   - 完成引導後設定檔寫在固定檔名且沒有暫存檔      （規則：「固定檔名 hunger-settings.json（檔名為驗收測試契約）…原子寫入」）
//   - 設定檔損毀且餐點庫為空時顯示引導且餐點庫不受影響（表：「設定檔損毀、餐點庫空」；followups Q-12，契約 §2.2、§2.3、§9.3 的種子
//     `{ "version": 1, "meals": [] }` 即可造出「餐點庫檔存在但沒有餐點」。Issue 驗收條件尚無對應 AC，待 Spec 補 AC 與驗收測試欄名稱）
//   「轉動中按操作引導」已由 #13 的 spin.spec.ts›轉動中時段分頁新增與操作引導皆停用 驗收，不重複。
//
// 本檔只用到 #10–#14 已有的功能（時段分頁、新增餐點、轉盤、不足彈窗）；不使用編輯、刪除、撞名、寫入失敗、結果保留（#16–#20），
// 因為 #21 的直接相依只到 #14。
//
// 啟動方式（契約 §9，followups Q-02）：一律經共用模組 support/hunger-app.ts 的 launchApp(plan) 啟動。
//   - 需要「準備好的餐點」的測試經由 launchWithMeals()：把依建立順序排列的 { name, periods }[] 當成種子（§9.3），
//     引導以「已完成」種子寫入（不經畫面略過），開啟時的不足彈窗與時段切換由共用模組處理。
//   - 需要看到引導的測試用 launchReady()：onboarding 為 'show'＝不寫設定檔（第一次使用，§9.2），只等四個分頁出現並調成預設尺寸，
//     不處理引導與彈窗；沿用既有目錄時，目錄裡已有的設定檔、餐點庫檔照舊（所以也用來重開）。
//   - launchWith()：同樣不寫任何種子，但不等主畫面（資料讀取失敗時畫面不是正常的四個分頁，屬 #25／#26）。
//   - prepareCompletedUserData()：直接寫入「引導已完成」的設定檔種子（§2.3、§9.3），不再啟動 App 經畫面略過；目錄中沒有餐點庫檔。
//
// 假設（Issue 未明確定義，採最保守寫法；見 QA 回報的「契約缺口」）：
//  - 說明卡（引導的卡片）不假設 role／aria 屬性，也不假設 class：以「同時包含『略過引導』按鈕與步驟膠囊『n／3』的最內層元素」當作說明卡。
//    步驟膠囊＝文字符合 /^[123]\s*[／/]\s*3$/ 的元素（容許全形或半形斜線）。「略過引導」「上一步」「下一步」「開始新增餐點」都是 role 為 button 的元素。
//    引導是否顯示＝「略過引導」按鈕是否存在（每一步都有）。
//  - 說明卡的標題與內文以文字比對（Issue 已逐字列出）：標題為「先選時段」「新增餐點」「轉盤決定」，內文以說明卡文字（空白全部壓掉後）包含 Issue 原文來判斷。
//  - 引導顯示時，背景的時段分頁可能被標成 inert 或 aria-hidden（常見的對話框作法），所以本檔在引導顯示期間一律用 CSS 選擇器（`[role="tab"]`、
//    `button` 加文字）定位背景元素，不用 getByRole。
//  - 聚光與遮罩的外觀沒有 DOM 契約，所以「聚光處不被遮罩」以畫面像素比對：引導顯示時與引導結束後（同一視窗、同樣的版面）的截圖，
//    在聚光目標區域（時段分頁、頁首以外的「新增餐點」按鈕、「轉盤！」按鈕，各內縮 4px）應幾乎相同（平均每個色頻差 < 12），
//    在其他目標與「操作引導」按鈕的區域應明顯不同（> 40；#1C1917 55% 蓋在米白底色上約差 120）。
//  - 時段分頁沿用 #11（role 為 tab、面板標題「〇〇的餐點」）；目前時段以面板標題讀出，不依賴 aria-selected。
//    新增餐點沿用 #12（button「新增餐點」、dialog「新增餐點」、textbox「餐點名稱」、時段 checkbox、button「＋ 新增」、button「取消」）；
//    「轉盤！／再轉一次」與 aria-live「〇〇就吃：名稱」沿用 #13；不足彈窗（dialog 名稱含「〇〇還不能轉盤」、按鈕「稍後再說」）與頁內提示
//    （文字「還差 N 個」）沿用 #14。
//  - 「操作引導」按鈕＝頁首 role 為 button、名稱為「操作引導」的元素（沿用 #11 保留的位置與 #13 的名稱）。
//  - 引導「結束」＝說明卡消失；結束後目前時段「不跳不足彈窗」＝畫面上沒有名稱含「〇〇還不能轉盤」「〇〇只剩 K 個餐點」的 dialog（多等 300ms 確認）。
//  - 設定檔 `hunger-settings.json` 的 JSON 結構由契約 §2.3 定義（version 1、onboardingCompleted），所以：
//      「引導已完成」的前置狀態以設定檔種子寫入（launchWithMeals、prepareCompletedUserData）；受測的「按略過引導後記為已完成」仍經畫面操作；
//      「設定檔不存在」＝沒有這個檔案；「設定檔損毀」＝內容是被截斷的 JSON 文字，或是合法 JSON 但不是物件（`[]`）。
//  - 餐點庫檔的 JSON 結構由契約 §2.2 定義，「餐點庫檔存在」的前置狀態以種子寫入（launchWithMeals；受測的新增行為仍經畫面）；
//    「餐點庫檔不存在」＝沒有這個檔案（全新目錄、或只寫入設定檔種子）；「餐點庫讀不到」＝在該路徑建立名為 hunger-meals.json 的資料夾（Issue 指定，沿用 #12 AC-18）。
//  - 嘗試新增餐點（AC-7、AC-9）：沿用 #12 persistence.spec.ts 的兩種方式——呼叫 preload 的 `window.hunger.addMeal(name, periods)`
//    （方法名稱與參數形式是 #12 的假設，不斷言拒絕的表現方式）與畫面操作（寬鬆：做得到才做）；嚴格斷言放在資料目錄的檔案與資料夾沒被改動。
//    錯誤畫面（#25／#26）的呈現不斷言。
//  - 轉盤一律用減少動畫（page.emulateMedia({ reducedMotion: 'reduce' }))，結果在按下後立即出現；一般動畫為預設（'no-preference'）。
//  - 視窗內容區用 `BrowserWindow.setContentSize(1280, 800)`（#13 同一手段）。
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { expect, test } from '@playwright/test';
import type { ElectronApplication, Locator, Page } from '@playwright/test';
import { LABELS, applySize, launchApp } from './support/hunger-app';
import type { Label, Launched, MealSeed } from './support/hunger-app';

const SPIN = '轉盤！';
const MEALS_FILE = 'hunger-meals.json';
const SETTINGS_FILE = 'hunger-settings.json';

const SKIP = '略過引導';
const PREV = '上一步';
const NEXT = '下一步';
const START = '開始新增餐點';

const LUNCH = ['牛肉麵', '滷肉飯', '排骨飯'] as const;

// 每個餐點只勾同一個時段
function only(label: Label, names: readonly string[]): MealSeed[] {
  return names.map((name) => ({ name, periods: [label] }));
}

// 設定檔損毀的兩種寫法：非 JSON（被截斷）、合法 JSON 但不是物件
const CORRUPT_SETTINGS_TEXT = '{"onboardingCompleted": tru';
const NON_OBJECT_SETTINGS_TEXT = '[]';

// ---------- 三步引導的文案（Issue「三步聚光燈」逐字） ----------

interface StepSpec {
  n: 1 | 2 | 3;
  title: string;
  body: string;
  buttons: readonly string[];
  absent: readonly string[];
}

const STEPS: readonly StepSpec[] = [
  {
    n: 1,
    title: '先選時段',
    body: 'Hunger 開啟時會依電腦時間自動選好時段（例如 12:00 會停在「午餐」），你也可以隨時點這裡切換。數字是該時段目前的餐點數。',
    buttons: [SKIP, NEXT],
    absent: [PREV, START],
  },
  {
    n: 2,
    title: '新增餐點',
    body: '每個時段至少要 3 個餐點才能轉盤。按「新增餐點」輸入名稱（最多 8 個字）並勾選適合的時段；同一個餐點可以勾好幾個時段，不用重複輸入。',
    buttons: [SKIP, PREV, NEXT],
    absent: [START],
  },
  {
    n: 3,
    title: '轉盤決定',
    body: '補滿 3 個餐點後，按結果區右邊的「轉盤！」，Hunger 會隨機選出一個。點結果的左半邊，就會用瀏覽器開啟 Google Maps 搜尋這個餐點。之後可從右上角「操作引導」再看一次。',
    buttons: [SKIP, PREV, START],
    absent: [NEXT],
  },
];

// ---------- 啟動與準備初始狀態 ----------

function makeUserDataDir(): string {
  return fs.mkdtempSync(path.join(os.tmpdir(), 'hunger-e2e-'));
}

// 以指定的 userData 目錄啟動，不等任何畫面元素（資料讀取失敗時畫面不是正常的四個分頁，屬 #25／#26）。重開 App ＝ 傳入同一個目錄。
// 不寫任何種子（onboarding 為 'show'、不給 meals）：目錄裡有什麼就用什麼。
async function launchWith(userDataDir: string): Promise<Launched> {
  return launchApp({ userDataDir, onboarding: 'show', mainScreen: false });
}

// 啟動並等主畫面（四個時段分頁）出現；不處理引導與彈窗（需要看到引導的測試用這個）。
// 引導顯示時背景可能 inert／aria-hidden，共用模組用 CSS 選擇器數分頁；內容區調成 1280×800，一般動畫為預設
// （轉盤的測試再用 spinOnce 切成減少動畫）。
async function launchReady(userDataDir: string): Promise<Launched> {
  return launchApp({ userDataDir, onboarding: 'show' });
}

interface LaunchPlan {
  // 依建立順序排列的餐點（建立時間順序＝清單順序）
  meals: readonly MealSeed[];
  // 啟動完成後停在哪個時段；預設為第一個餐點的第一個時段（沒有餐點、也沒指定時不切換）
  tab?: Label;
  // 沿用既有的 userData 目錄（重開 App 用）；不指定就建立全新的暫存目錄
  userDataDir?: string;
}

// 啟動 App 並準備初始狀態（與 #16–#20 的 launchWithMeals 同形）：餐點與「引導已完成」都以種子寫入（§9.3），
// 引導結束不為目前時段跳窗，所以只有開啟時預選到不足的時段才可能有 #14 的彈窗，由共用模組關掉。
async function launchWithMeals(plan: LaunchPlan): Promise<Launched> {
  return launchApp({ meals: plan.meals, tab: plan.tab, userDataDir: plan.userDataDir });
}

// 準備一個「引導已完成」的 userData 目錄：直接寫入設定檔種子（§2.3：version 1、onboardingCompleted true；UTF-8、無 BOM），
// 目錄中不會有餐點庫檔。
function prepareCompletedUserData(): string {
  const userDataDir = makeUserDataDir();
  fs.writeFileSync(
    path.join(userDataDir, SETTINGS_FILE),
    JSON.stringify({ version: 1, onboardingCompleted: true }, null, 2),
    'utf8',
  );
  return userDataDir;
}

// 只關閉 App，不刪目錄（需要重開的測試用）
async function closeOnly({ app }: Launched): Promise<void> {
  await app.close().catch(() => undefined);
}

// 關閉目前的 App 並刪除所有暫存目錄。清理失敗時「回傳」錯誤而不是拋出（理由同 skeleton.spec.ts：
// finally 中拋出會蓋掉 try 區塊內原本的斷言錯誤）。呼叫端的寫法：
//   finally { cleanupError = await cleanup(current, dirs); }
//   if (cleanupError) throw cleanupError;
async function cleanup(current: Launched | null, dirs: readonly string[]): Promise<unknown> {
  if (current !== null) await closeOnly(current);
  let firstError: unknown;
  for (const dir of dirs) {
    try {
      // 測試可能把資料檔做成資料夾，force 遞迴刪除即可
      fs.rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
    } catch (error) {
      console.warn(`清理暫存目錄失敗：${dir}`, error);
      firstError ??= error;
    }
  }
  return firstError;
}

// ---------- 首次引導（說明卡）的定位與操作 ----------

// 「略過引導」每一步都有；它存在＝引導顯示中
function guideSkip(page: Page): Locator {
  return page.getByRole('button', { name: SKIP, exact: true });
}

// 步驟膠囊「n／3」（容許半形斜線）
function stepPill(page: Page): Locator {
  return page.getByText(/^\s*[123]\s*[／/]\s*3\s*$/);
}

// 說明卡＝同時包含「略過引導」按鈕與步驟膠囊的最內層元素（文件順序中最後一個符合者）
function guideCard(page: Page): Locator {
  return page.locator('*').filter({ has: guideSkip(page) }).filter({ has: stepPill(page) }).last();
}

async function guideStep(page: Page): Promise<number | null> {
  const pill = stepPill(page);
  if ((await pill.count()) === 0) return null;
  const match = /([123])/.exec((await pill.first().textContent()) ?? '');
  return match === null ? null : Number(match[1]);
}

function squash(text: string): string {
  return text.replace(/\s+/g, '');
}

// 說明卡顯示第 n 步：膠囊、標題、內文、該步有的按鈕，且沒有該步不該有的按鈕
async function expectStep(page: Page, n: 1 | 2 | 3): Promise<void> {
  const spec = STEPS[n - 1];
  await expect(guideSkip(page), `第 ${n} 步：應顯示引導`).toBeVisible();
  await expect.poll(() => guideStep(page), { message: `步驟膠囊應為「${n}／3」` }).toBe(n);
  const card = guideCard(page);
  await expect(card, `第 ${n} 步：標題「${spec.title}」`).toContainText(spec.title);
  expect(squash(await card.innerText()), `第 ${n} 步：內文應為 Issue 規定的文案`).toContain(squash(spec.body));
  for (const name of spec.buttons) {
    await expect(card.getByRole('button', { name, exact: true }), `第 ${n} 步：應有按鈕「${name}」`).toBeVisible();
  }
  for (const name of spec.absent) {
    await expect(card.getByRole('button', { name, exact: true }), `第 ${n} 步：不應有按鈕「${name}」`).toHaveCount(0);
  }
}

async function clickGuide(page: Page, name: string): Promise<void> {
  await guideCard(page).getByRole('button', { name, exact: true }).click();
}

// 目前沒有引導：資料載入後引導才會出現，所以先多等一下再確認
async function expectNoGuide(page: Page, message: string): Promise<void> {
  await page.waitForTimeout(800);
  await expect(guideSkip(page), `${message}（沒有「${SKIP}」）`).toHaveCount(0);
  await expect(stepPill(page), `${message}（沒有步驟膠囊）`).toHaveCount(0);
}

// 略過引導並確認引導消失（引導必須正顯示中）
async function skipOnboarding(page: Page): Promise<void> {
  const skip = guideSkip(page);
  await expect(skip).toBeVisible();
  await skip.click();
  await expect(skip).toBeHidden();
}

// Tab 只在說明卡內循環：往前、往後各按「按鈕數 × 2 + 2」次，每次焦點都在說明卡內，且繞過每一個按鈕
async function expectTabTrapped(page: Page, buttons: readonly string[], where: string): Promise<void> {
  const card = await guideCard(page).elementHandle();
  if (card === null) throw new Error(`${where}：找不到說明卡`);
  try {
    const presses = buttons.length * 2 + 2;
    const visited: string[] = [];
    for (const key of ['Tab', 'Shift+Tab']) {
      for (let i = 1; i <= presses; i++) {
        await page.keyboard.press(key);
        const focus = await card.evaluate((root) => {
          const active = document.activeElement;
          return {
            inside: active !== null && root.contains(active),
            label: (active?.getAttribute('aria-label') ?? active?.textContent ?? active?.tagName ?? '').trim(),
          };
        });
        expect(focus.inside, `${where}：按 ${key} 第 ${i} 次後焦點應仍在說明卡內（目前在「${focus.label}」）`).toBe(true);
        visited.push(focus.label);
      }
    }
    for (const name of buttons) {
      expect(
        visited.some((label) => label.includes(name)),
        `${where}：Tab 循環應繞過「${name}」（實際依序：${visited.join('、')}）`,
      ).toBe(true);
    }
  } finally {
    await card.dispose();
  }
}

// ---------- 不足彈窗（#14 的「還不能轉盤」與 #20 的「只剩 K 個餐點」） ----------

const ANY_POPUP = /(早餐|午餐|晚餐|宵夜)(還不能轉盤|只剩 \d 個餐點)/;

function anyPopupOf(page: Page): Locator {
  return page.getByRole('dialog', { name: ANY_POPUP });
}

// 若出現（切到或開啟時停在不足 3 個的時段）就按「稍後再說」；沒出現就直接回傳。timeoutMs 內都沒出現視為沒有。
async function dismissAnyPopup(page: Page, timeoutMs = 500): Promise<void> {
  const popup = anyPopupOf(page);
  try {
    await popup.waitFor({ state: 'visible', timeout: timeoutMs });
  } catch {
    return;
  }
  await popup.getByRole('button', { name: '稍後再說', exact: true }).click();
  await expect(popup).toBeHidden();
}

// 彈窗若會出現，在畫面更新的同一時間就會出現；多等一下再確認沒有彈窗
async function expectNoPopup(page: Page, message: string): Promise<void> {
  await page.waitForTimeout(300);
  await expect(anyPopupOf(page), message).toHaveCount(0);
}

// ---------- 分頁、清單與計數 ----------

function tabOf(page: Page, label: Label): Locator {
  return page.locator('[role="tab"]').filter({ hasText: label });
}

// 切到指定時段；若跳出不足彈窗就關掉（不論這次開啟是否跳過）
async function selectTab(page: Page, label: Label): Promise<void> {
  await tabOf(page, label).click();
  await dismissAnyPopup(page);
  await expect(page.getByText(`${label}的餐點`, { exact: true })).toBeVisible();
}

// 目前正在看的時段（讀面板標題「〇〇的餐點」）
async function currentPeriod(page: Page): Promise<Label> {
  const heading = page.getByText(/^(早餐|午餐|晚餐|宵夜)的餐點$/);
  await expect(heading).toBeVisible();
  const text = ((await heading.textContent()) ?? '').trim();
  const label = LABELS.find((candidate) => text.startsWith(candidate));
  if (label === undefined) throw new Error(`讀不出目前時段：「${text}」`);
  return label;
}

// 時段分頁上的計數徽章（分頁文字裡最後一組數字）
async function badgeCount(page: Page, label: Label): Promise<number | null> {
  return tabOf(page, label).evaluate((el) => {
    const matches = (el.textContent ?? '').match(/\d+/g);
    return matches === null ? null : Number(matches[matches.length - 1]);
  });
}

// 目前時段清單由上往下的餐點名稱（去掉時段標籤、「本次結果」與空白），不含對話框內的清單
async function rowNames(page: Page): Promise<string[]> {
  const texts = await page
    .locator('[role="listitem"], li')
    .evaluateAll((rows) =>
      rows.filter((row) => row.closest('[role="dialog"], dialog') === null).map((row) => (row.textContent ?? '').trim()),
    );
  return texts.map((text) => squash(text.replace('本次結果', '').replace(/(早餐|午餐|晚餐|宵夜)/g, '')));
}

function guideButton(page: Page): Locator {
  return page.getByRole('button', { name: '操作引導', exact: true });
}

const NOT_ENOUGH_HINT = '還差 3 個';

// ---------- 表單：新增 ----------

function addDialogOf(page: Page): Locator {
  return page.getByRole('dialog', { name: '新增餐點' });
}

function nameInput(dialog: Locator): Locator {
  return dialog.getByRole('textbox', { name: '餐點名稱' });
}

// 時段 checkbox：名稱容許帶有「新加」
function periodBox(dialog: Locator, label: Label): Locator {
  return dialog.getByRole('checkbox', { name: new RegExp(`^${label}(\\s*新加)?$`) });
}

async function setPeriods(dialog: Locator, periods: readonly Label[]): Promise<void> {
  for (const label of LABELS) {
    await periodBox(dialog, label).setChecked(periods.includes(label));
  }
}

async function checkedPeriods(dialog: Locator): Promise<Label[]> {
  const result: Label[] = [];
  for (const label of LABELS) {
    if (await periodBox(dialog, label).isChecked()) result.push(label);
  }
  return result;
}

function addButton(dialog: Locator): Locator {
  return dialog.getByRole('button', { name: /^[＋+]?\s*新增$/ });
}

function cancelButton(dialog: Locator): Locator {
  return dialog.getByRole('button', { name: '取消', exact: true });
}

function openAddButton(page: Page): Locator {
  return page.getByRole('button', { name: '新增餐點', exact: true });
}

// 在目前正在看的時段新增一個勾指定時段的餐點（表單的時段勾選明確設定，不依賴預勾的時段；名稱必須不與既有餐點同名）
async function addMealHere(page: Page, name: string, periods: readonly Label[]): Promise<void> {
  await openAddButton(page).click();
  const dialog = addDialogOf(page);
  await expect(dialog).toBeVisible();
  await nameInput(dialog).fill(name);
  await setPeriods(dialog, periods);
  const add = addButton(dialog);
  await expect(add).toBeEnabled();
  await add.click();
  await expect(dialog).toBeHidden();
}

// ---------- 轉盤與結果（沿用 #13） ----------

interface MealResult {
  label: string;
  name: string;
}

// 讀取 aria-live 區域朗讀的結果「〇〇就吃：名稱」；沒有結果時回傳 null
async function readHeard(page: Page): Promise<MealResult | null> {
  const texts = await page
    .locator('[aria-live="polite"]')
    .evaluateAll((elements) => elements.map((element) => (element.textContent ?? '').trim()));
  for (const text of texts) {
    const match = /^(早餐|午餐|晚餐|宵夜)就吃\s*[：:]?\s*(.+)$/s.exec(text);
    if (match !== null) return { label: match[1], name: match[2].trim() };
  }
  return null;
}

// 用減少動畫轉一次：結果在按下後立即出現。回傳轉出的結果。
async function spinOnce(page: Page): Promise<MealResult> {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const button = page.getByRole('button', { name: /^(轉盤！|再轉一次)$/ });
  await expect(button).toBeEnabled();
  await button.click();
  await expect.poll(() => readHeard(page), { timeout: 2000, message: '應出現結果「〇〇就吃：名稱」' }).not.toBeNull();
  const heard = await readHeard(page);
  if (heard === null) throw new Error('unreachable');
  return heard;
}

// ---------- 資料檔 ----------

function mealsPath(userDataDir: string): string {
  return path.join(userDataDir, MEALS_FILE);
}

function settingsPath(userDataDir: string): string {
  return path.join(userDataDir, SETTINGS_FILE);
}

function readBytes(file: string): Buffer | null {
  return fs.existsSync(file) ? fs.readFileSync(file) : null;
}

// 契約 §2.7：App 的檔案名稱。正式檔（§2.7.1）、舊檔（§2.7.2，錨定完整比對）、暫存檔（§2.6.2：`<正式檔名>.<pid>-<8 位小寫十六進位>.tmp`）
const OFFICIAL_FILES: readonly string[] = [MEALS_FILE, SETTINGS_FILE, 'hunger-map-log.json'];
const OLD_FILE_RE = /^hunger-(meals|map-log)\.corrupt-\d{8}-\d{6}(-\d+)?\.json$/;
const TEMP_FILE_RE = /^hunger-(meals|settings|map-log)\.json\.\d+-[0-9a-f]{8}\.tmp$/;

// 資料目錄中 App 的殘留（契約 §2.7.3、§2.7.4）：符合暫存檔正規表示式的項目，以及任何以 hunger- 開頭、但不是正式檔或舊檔的項目。
// Chromium 自己的項目（Cache、Local Storage、Preferences 等）不屬於 App 資料，不算殘留（§2.7.4）。
function strayEntries(userDataDir: string): string[] {
  return fs
    .readdirSync(userDataDir)
    .filter(
      (name) => TEMP_FILE_RE.test(name) || (name.startsWith('hunger-') && !OFFICIAL_FILES.includes(name) && !OLD_FILE_RE.test(name)),
    );
}

// 嘗試新增餐點（讀取失敗狀態下必須被拒絕）：先呼叫 preload API，再用畫面（寬鬆：做得到才做）。回傳 preload API 是否存在。
async function tryAddMealAnyWay(page: Page, name: string): Promise<boolean> {
  const available = await page.evaluate(async (n) => {
    const api = (window as unknown as { hunger?: { addMeal?: (...args: unknown[]) => unknown } }).hunger;
    if (api === undefined || typeof api.addMeal !== 'function') return false;
    try {
      await api.addMeal(n, ['lunch']);
    } catch {
      // 被拒絕是預期的表現之一；不斷言拒絕的方式
    }
    return true;
  }, name);
  await page.waitForTimeout(500);

  const trigger = openAddButton(page);
  if (await trigger.isVisible().catch(() => false)) {
    await trigger.click({ timeout: 2000 }).catch(() => undefined);
    const dialog = addDialogOf(page);
    if (await dialog.isVisible().catch(() => false)) {
      await nameInput(dialog).fill(name).catch(() => undefined);
      const submit = addButton(dialog);
      if (await submit.isEnabled().catch(() => false)) await submit.click({ timeout: 2000 }).catch(() => undefined);
    }
  }
  await page.waitForTimeout(500);
  return available;
}

// 沒有錯誤畫面（#25「讀不到你的餐點資料」、#26「找不到餐點資料」）
async function expectNoErrorScreen(page: Page, message: string): Promise<void> {
  await expect(page.getByText(/讀不到你的餐點資料|找不到餐點資料/), message).toHaveCount(0);
}

// ---------- 畫面像素比對（聚光與遮罩） ----------

interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

function inset(rect: Rect, by: number): Rect {
  const dx = Math.min(by, Math.floor(rect.width / 4));
  const dy = Math.min(by, Math.floor(rect.height / 4));
  return { x: rect.x + dx, y: rect.y + dy, width: rect.width - 2 * dx, height: rect.height - 2 * dy };
}

function union(rects: readonly Rect[]): Rect {
  const left = Math.min(...rects.map((r) => r.x));
  const top = Math.min(...rects.map((r) => r.y));
  const right = Math.max(...rects.map((r) => r.x + r.width));
  const bottom = Math.max(...rects.map((r) => r.y + r.height));
  return { x: left, y: top, width: right - left, height: bottom - top };
}

async function boxOf(locator: Locator, what: string): Promise<Rect> {
  const box = await locator.first().boundingBox();
  if (box === null) throw new Error(`量不到「${what}」的位置`);
  return box;
}

// 兩張截圖在指定區域（CSS 像素）內，每個色頻的平均絕對差（0–255）。在 renderer 內用 OffscreenCanvas 解碼，不需要額外套件。
async function meanDiff(page: Page, a: Buffer, b: Buffer, rect: Rect): Promise<number> {
  return page.evaluate(
    async ({ a64, b64, r }) => {
      const decode = async (base64: string): Promise<{ ctx: OffscreenCanvasRenderingContext2D; scale: number }> => {
        const bin = atob(base64);
        const bytes = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
        const bitmap = await createImageBitmap(new Blob([bytes], { type: 'image/png' }));
        const canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
        const ctx = canvas.getContext('2d');
        if (ctx === null) throw new Error('無法建立 2D context');
        ctx.drawImage(bitmap, 0, 0);
        return { ctx, scale: bitmap.width / window.innerWidth };
      };
      const [first, second] = await Promise.all([decode(a64), decode(b64)]);
      const x = Math.round(r.x * first.scale);
      const y = Math.round(r.y * first.scale);
      const w = Math.max(1, Math.round(r.width * first.scale));
      const h = Math.max(1, Math.round(r.height * first.scale));
      const da = first.ctx.getImageData(x, y, w, h).data;
      const db = second.ctx.getImageData(x, y, w, h).data;
      let sum = 0;
      let count = 0;
      for (let i = 0; i < da.length; i += 4) {
        sum += Math.abs(da[i] - db[i]) + Math.abs(da[i + 1] - db[i + 1]) + Math.abs(da[i + 2] - db[i + 2]);
        count += 3;
      }
      return sum / count;
    },
    { a64: a.toString('base64'), b64: b.toString('base64'), r: rect },
  );
}

// ---------- 測試 ----------

test('第一次開啟顯示三步引導且結束後各時段還差三個', async () => {
  const dirs = [makeUserDataDir()];
  let current: Launched | null = null;
  let cleanupError: unknown;
  try {
    // 全新資料目錄（餐點庫全空、沒有任何資料檔）：畫面出現後自動顯示第 1 步，不需要任何操作
    current = await launchReady(dirs[0]);
    const { page } = current;
    await expectStep(page, 1);
    await expectNoPopup(page, '引導顯示中不應有不足彈窗');

    // 依序：時段 → 新增餐點 → 轉盤與點結果開地圖
    await clickGuide(page, NEXT);
    await expectStep(page, 2);
    await clickGuide(page, NEXT);
    await expectStep(page, 3);

    // 「上一步」回到前一步，再往前走
    await clickGuide(page, PREV);
    await expectStep(page, 2);
    await clickGuide(page, NEXT);
    await expectStep(page, 3);

    // 結束引導（略過；「開始新增餐點」見下一個測試）
    await clickGuide(page, SKIP);
    await expect(guideSkip(page)).toBeHidden();
    await expect(stepPill(page)).toHaveCount(0);

    // 引導結束後，每個時段都顯示「還差 3 個」（設計稿 10）：分頁徽章 0、結果區的頁內提示「還差 3 個」
    // 切到其他時段時依 #14 規則 1 會跳窗，selectTab() 會關掉
    for (const label of LABELS) {
      await selectTab(page, label);
      await expect(page.getByText(NOT_ENOUGH_HINT, { exact: true }), `${label}：應顯示「${NOT_ENOUGH_HINT}」`).toBeVisible();
      expect(await badgeCount(page, label), `${label}：分頁徽章應為 0`).toBe(0);
    }
  } finally {
    cleanupError = await cleanup(current, dirs);
  }
  if (cleanupError) throw cleanupError;
});

test('開始新增餐點結束引導並開啟表單且不跳窗', async () => {
  const dirs = [makeUserDataDir()];
  let current: Launched | null = null;
  let cleanupError: unknown;
  try {
    current = await launchReady(dirs[0]);
    const { page } = current;
    await expectStep(page, 1);
    await clickGuide(page, NEXT);
    await clickGuide(page, NEXT);
    await expectStep(page, 3);
    const period = await currentPeriod(page);

    // 第 3 步按「開始新增餐點」：引導結束，新增表單開啟並預勾目前時段
    await clickGuide(page, START);
    await expect(guideSkip(page)).toBeHidden();
    await expect(stepPill(page)).toHaveCount(0);
    const dialog = addDialogOf(page);
    await expect(dialog).toBeVisible();
    expect(await checkedPeriods(dialog), `表單應只預勾目前時段「${period}」`).toEqual([period]);

    // 不為目前時段跳不足彈窗（引導已說明過；設計 §4.4 例外）
    await expectNoPopup(page, `引導結束後不應為目前時段「${period}」跳不足彈窗`);

    // 關閉表單之後也一樣沒有彈窗，頁內提示「還差 3 個」常駐
    await cancelButton(dialog).click();
    await expect(dialog).toBeHidden();
    await expectNoPopup(page, `取消表單後不應為目前時段「${period}」跳不足彈窗`);
    await expect(page.getByText(NOT_ENOUGH_HINT, { exact: true })).toBeVisible();
  } finally {
    cleanupError = await cleanup(current, dirs);
  }
  if (cleanupError) throw cleanupError;
});

test('只靠引導完成新增三個轉盤看到結果', async () => {
  const dirs = [makeUserDataDir()];
  let current: Launched | null = null;
  let cleanupError: unknown;
  try {
    current = await launchReady(dirs[0]);
    const { page } = current;

    // 只照引導操作：第 1 步 → 下一步 → 第 2 步 → 下一步 → 第 3 步 → 「開始新增餐點」（不開任何文件、不碰設定或資料檔）
    await expectStep(page, 1);
    await clickGuide(page, NEXT);
    await expectStep(page, 2);
    await clickGuide(page, NEXT);
    await expectStep(page, 3);
    const period = await currentPeriod(page);
    await clickGuide(page, START);

    // 新增 3 個餐點：不改預勾的時段，只輸入名稱
    for (const [index, name] of LUNCH.entries()) {
      if (index > 0) await openAddButton(page).click();
      const dialog = addDialogOf(page);
      await expect(dialog).toBeVisible();
      expect(await checkedPeriods(dialog), `第 ${index + 1} 個：表單應預勾目前時段「${period}」`).toEqual([period]);
      await nameInput(dialog).fill(name);
      await expect(addButton(dialog)).toBeEnabled();
      await addButton(dialog).click();
      await expect(dialog).toBeHidden();
    }

    // 補滿 3 個：目前時段 3 個、不足提示消失、「轉盤！」可按
    expect(await badgeCount(page, period)).toBe(3);
    await expect(page.getByText(/^還差 [123] 個(才能轉)?$/)).toHaveCount(0);
    await expect(page.getByRole('button', { name: SPIN, exact: true })).toBeEnabled();

    // 轉盤 → 看到結果：「〇〇就吃」加上剛新增的其中一個餐點
    const result = await spinOnce(page);
    expect(result.label).toBe(period);
    expect(LUNCH as readonly string[]).toContain(result.name);
    await expect(page.getByText(`${period}就吃`, { exact: true })).toBeVisible();
    await expect(page.getByRole('button', { name: '再轉一次', exact: true })).toBeVisible();
  } finally {
    cleanupError = await cleanup(current, dirs);
  }
  if (cleanupError) throw cleanupError;
});

test('完成後不再自動顯示且可從操作引導重看', async () => {
  test.setTimeout(180_000);
  const dirs = [makeUserDataDir(), makeUserDataDir()];
  let current: Launched | null = null;
  let cleanupError: unknown;
  try {
    // --- 甲：以「開始新增餐點」完成，不新增任何餐點（餐點庫仍是空的）---
    current = await launchReady(dirs[0]);
    await expectStep(current.page, 1);
    await clickGuide(current.page, NEXT);
    await clickGuide(current.page, NEXT);
    await clickGuide(current.page, START);
    const form = addDialogOf(current.page);
    await expect(form).toBeVisible();
    await cancelButton(form).click();
    await expect(form).toBeHidden();
    await closeOnly(current);
    current = null;

    // 重開：餐點庫仍是空的，但引導已完成 → 不再自動顯示（彈窗依 #14 規則 1 可能出現，先關掉）
    current = await launchReady(dirs[0]);
    await dismissAnyPopup(current.page, 1500);
    await expectNoGuide(current.page, '完成引導後重開，餐點庫仍空，不應再自動顯示引導');

    // 按頁首「操作引導」→ 從第 1 步重新顯示（重看不受餐點庫是否為空限制）
    await guideButton(current.page).click();
    await expectStep(current.page, 1);
    await skipOnboarding(current.page);
    await closeOnly(current);
    current = null;

    // --- 乙：以「略過引導」完成 ---
    current = await launchReady(dirs[1]);
    await expectStep(current.page, 1);
    await skipOnboarding(current.page);
    await closeOnly(current);
    current = null;

    current = await launchReady(dirs[1]);
    await dismissAnyPopup(current.page, 1500);
    await expectNoGuide(current.page, '略過引導後重開，不應再自動顯示引導');

    // 這次餐點庫有資料（目前時段補滿 3 個）：操作引導仍從第 1 步重新顯示，且可以逐步走完
    const period = await currentPeriod(current.page);
    for (const name of LUNCH) await addMealHere(current.page, name, [period]);
    expect(await badgeCount(current.page, period)).toBe(3);
    await guideButton(current.page).click();
    await expectStep(current.page, 1);
    await clickGuide(current.page, NEXT);
    await expectStep(current.page, 2);
    await clickGuide(current.page, NEXT);
    await expectStep(current.page, 3);
    await skipOnboarding(current.page);
    // 餐點沒有因為重看引導而改變
    expect(await badgeCount(current.page, period)).toBe(3);
  } finally {
    cleanupError = await cleanup(current, dirs);
  }
  if (cleanupError) throw cleanupError;
});

test('Esc 與略過結束引導且 Tab 在說明卡內循環', async () => {
  test.setTimeout(120_000);
  const dirs = [makeUserDataDir()];
  let current: Launched | null = null;
  let cleanupError: unknown;
  try {
    current = await launchReady(dirs[0]);
    const { page } = current;

    // 第 1 步、第 2 步：Tab（與 Shift+Tab）只在說明卡內循環，且繞過說明卡的每個按鈕
    await expectStep(page, 1);
    await expectTabTrapped(page, STEPS[0].buttons, '第 1 步');
    await expectStep(page, 1);
    await clickGuide(page, NEXT);
    await expectStep(page, 2);
    await expectTabTrapped(page, STEPS[1].buttons, '第 2 步');
    await expectStep(page, 2);

    // 在第 2 步按 Esc → 引導結束（等同略過引導），不開新增表單
    await page.keyboard.press('Escape');
    await expect(guideSkip(page)).toBeHidden();
    await expect(stepPill(page)).toHaveCount(0);
    await expect(addDialogOf(page)).toHaveCount(0);

    // 從「操作引導」重看：走到第 3 步，Tab 仍只在說明卡內循環；按「略過引導」結束
    await dismissAnyPopup(page);
    await guideButton(page).click();
    await expectStep(page, 1);
    await clickGuide(page, NEXT);
    await clickGuide(page, NEXT);
    await expectStep(page, 3);
    await expectTabTrapped(page, STEPS[2].buttons, '第 3 步');
    await expectStep(page, 3);
    await clickGuide(page, SKIP);
    await expect(guideSkip(page)).toBeHidden();
    await expect(stepPill(page)).toHaveCount(0);
    await expect(addDialogOf(page)).toHaveCount(0);
  } finally {
    cleanupError = await cleanup(current, dirs);
  }
  if (cleanupError) throw cleanupError;
});

test('設定檔損毀不影響餐點庫', async () => {
  test.setTimeout(120_000);
  const userDataDir = makeUserDataDir();
  let current: Launched | null = null;
  let cleanupError: unknown;
  try {
    // 準備：餐點庫有資料（午餐 3 個）、引導已完成；關閉 App 後把設定檔改成損毀的內容
    current = await launchWithMeals({ userDataDir, meals: only('午餐', LUNCH) });
    await closeOnly(current);
    current = null;
    fs.writeFileSync(settingsPath(userDataDir), CORRUPT_SETTINGS_TEXT);
    const mealsBefore = readBytes(mealsPath(userDataDir));
    expect(mealsBefore, '餐點庫檔應已存在').not.toBeNull();
    const mtimeBefore = fs.statSync(mealsPath(userDataDir)).mtimeMs;

    // 開啟：不出現錯誤畫面（主畫面的四個時段分頁出現）、不自動顯示引導（餐點庫非空）
    current = await launchReady(userDataDir);
    const { page } = current;
    await dismissAnyPopup(page, 1500);
    await expectNoErrorScreen(page, '設定檔損毀不應出現錯誤畫面');
    await expectNoGuide(page, '餐點庫有資料時，設定檔損毀也不應自動顯示引導');

    // 餐點庫完整：午餐 3 個、順序不變，其他時段沒有餐點
    await selectTab(page, '午餐');
    expect(await rowNames(page)).toEqual([...LUNCH]);
    expect(await badgeCount(page, '午餐')).toBe(3);
    for (const label of LABELS.filter((l) => l !== '午餐')) {
      expect(await badgeCount(page, label), `${label}應沒有餐點`).toBe(0);
    }

    // 可以正常轉盤
    const result = await spinOnce(page);
    expect(result.label).toBe('午餐');
    expect(LUNCH as readonly string[]).toContain(result.name);

    // 餐點庫檔內容未被改寫（逐位元組相同、修改時間不變）
    const mealsAfter = readBytes(mealsPath(userDataDir));
    expect(mealsAfter, '餐點庫檔不得被刪除').not.toBeNull();
    expect(mealsAfter!.equals(mealsBefore!), '餐點庫檔內容不得被改寫').toBe(true);
    expect(fs.statSync(mealsPath(userDataDir)).mtimeMs).toBe(mtimeBefore);

    // 關閉 App 後再確認一次（排除「結束時才寫入」）
    await closeOnly(current);
    current = null;
    expect(readBytes(mealsPath(userDataDir))!.equals(mealsBefore!)).toBe(true);
  } finally {
    cleanupError = await cleanup(current, [userDataDir]);
  }
  if (cleanupError) throw cleanupError;
});

test('引導已完成但餐點庫檔不存在時不以空白餐點庫開啟', async () => {
  test.setTimeout(120_000);
  let userDataDir: string | null = null;
  let current: Launched | null = null;
  let cleanupError: unknown;
  try {
    // 準備：引導已完成（設定檔種子）、資料目錄沒有 hunger-meals.json
    userDataDir = prepareCompletedUserData();
    const dir = userDataDir;
    expect(fs.existsSync(mealsPath(dir)), '準備好的目錄不應有餐點庫檔').toBe(false);
    const settingsBefore = readBytes(settingsPath(dir));
    expect(settingsBefore, '完成引導後應已記錄在 hunger-settings.json').not.toBeNull();
    const mtimeBefore = fs.statSync(settingsPath(dir)).mtimeMs;
    const entriesBefore = fs.readdirSync(dir).sort();

    // 開啟：讀取失敗狀態（錯誤畫面屬 #26，不斷言）。不顯示引導；任何新增都被拒絕
    current = await launchWith(dir);
    const { page } = current;
    await page.waitForTimeout(1500);
    await expectNoGuide(page, '引導已完成、餐點庫檔不存在時不應顯示引導');
    const apiAvailable = await tryAddMealAnyWay(page, '牛肉麵');
    expect(apiAvailable, 'window.hunger.addMeal 應存在（沿用 #12 的假設）').toBe(true);

    // 資料目錄沒有建立 hunger-meals.json；hunger-settings.json 內容不變
    expect(fs.existsSync(mealsPath(dir)), '不得建立 hunger-meals.json（不以可新增的空白餐點庫運作）').toBe(false);
    expect(readBytes(settingsPath(dir))!.equals(settingsBefore!), 'hunger-settings.json 內容不得改變').toBe(true);
    expect(fs.statSync(settingsPath(dir)).mtimeMs).toBe(mtimeBefore);
    expect(strayEntries(dir)).toEqual([]);

    // 關閉 App 後再確認一次
    await closeOnly(current);
    current = null;
    expect(fs.existsSync(mealsPath(dir))).toBe(false);
    expect(readBytes(settingsPath(dir))!.equals(settingsBefore!)).toBe(true);
    expect(fs.readdirSync(dir).filter((name) => /hunger|meals/i.test(name)).sort()).toEqual(
      entriesBefore.filter((name) => /hunger|meals/i.test(name)),
    );
  } finally {
    cleanupError = await cleanup(current, userDataDir === null ? [] : [userDataDir]);
  }
  if (cleanupError) throw cleanupError;
});

test('引導未完成且餐點庫檔不存在時視為第一次使用', async () => {
  test.setTimeout(180_000);
  const dirs = [makeUserDataDir(), makeUserDataDir(), makeUserDataDir()];
  let current: Launched | null = null;
  let cleanupError: unknown;
  // 空的餐點庫主畫面＋第 1 步引導；不是錯誤畫面
  const expectFirstUse = async (page: Page, where: string): Promise<void> => {
    await expectNoErrorScreen(page, `${where}：不應出現錯誤畫面`);
    await expectStep(page, 1);
    await expect(page.locator('[role="tab"]'), `${where}：應是主畫面的四個時段分頁`).toHaveCount(4);
    for (const label of LABELS) expect(await badgeCount(page, label), `${where}：${label}應沒有餐點`).toBe(0);
  };
  try {
    // --- 甲：沒有任何資料檔（設定檔不存在）---
    current = await launchReady(dirs[0]);
    expect(fs.existsSync(settingsPath(dirs[0]))).toBe(false);
    await expectFirstUse(current.page, '設定檔不存在');
    await closeOnly(current);
    current = null;

    // --- 乙：設定檔損毀（被截斷的 JSON）、餐點庫檔不存在 ---
    fs.writeFileSync(settingsPath(dirs[1]), CORRUPT_SETTINGS_TEXT);
    current = await launchReady(dirs[1]);
    await expectFirstUse(current.page, '設定檔損毀');
    // 空的餐點庫是可寫入的：略過引導後可以新增餐點，餐點庫檔因此建立
    const period = await currentPeriod(current.page);
    await skipOnboarding(current.page);
    await addMealHere(current.page, '牛肉麵', [period]);
    await expect.poll(() => fs.existsSync(mealsPath(dirs[1])), { message: '新增成功後應寫出 hunger-meals.json' }).toBe(true);
    expect(() => JSON.parse(fs.readFileSync(mealsPath(dirs[1]), 'utf8'))).not.toThrow();
    // 損毀的設定檔被「已完成」的紀錄取代：重開後不再顯示引導，且餐點還在
    await expect
      .poll(() => {
        try {
          const parsed: unknown = JSON.parse(fs.readFileSync(settingsPath(dirs[1]), 'utf8'));
          return parsed !== null && typeof parsed === 'object' && !Array.isArray(parsed);
        } catch {
          return false;
        }
      }, { message: '完成引導後，損毀的設定檔應被改寫成可解析的紀錄' })
      .toBe(true);
    await closeOnly(current);
    current = null;
    current = await launchReady(dirs[1]);
    await dismissAnyPopup(current.page, 1500);
    await expectNoGuide(current.page, '損毀的設定檔被完成紀錄取代後，重開不應再顯示引導');
    expect(await badgeCount(current.page, period)).toBe(1);
    await closeOnly(current);
    current = null;

    // --- 丙：設定檔是合法 JSON 但不是物件（schema 驗證失敗，視為損毀）、餐點庫檔不存在 ---
    fs.writeFileSync(settingsPath(dirs[2]), NON_OBJECT_SETTINGS_TEXT);
    current = await launchReady(dirs[2]);
    await expectFirstUse(current.page, '設定檔不是物件');
  } finally {
    cleanupError = await cleanup(current, dirs);
  }
  if (cleanupError) throw cleanupError;
});

test('設定檔損毀且餐點庫讀不到時不當成第一次使用', async () => {
  test.setTimeout(120_000);
  const userDataDir = makeUserDataDir();
  let current: Launched | null = null;
  let cleanupError: unknown;
  try {
    // 準備：設定檔損毀；hunger-meals.json 的位置是一個資料夾（讀檔錯誤是 EISDIR，不是 ENOENT）
    fs.writeFileSync(settingsPath(userDataDir), CORRUPT_SETTINGS_TEXT);
    const settingsBefore = fs.readFileSync(settingsPath(userDataDir));
    const settingsMtime = fs.statSync(settingsPath(userDataDir)).mtimeMs;
    const dirAsFile = mealsPath(userDataDir);
    fs.mkdirSync(dirAsFile);
    const sentinel = path.join(dirAsFile, 'keep.txt');
    fs.writeFileSync(sentinel, '使用者放在這裡的檔案');
    const sentinelBytes = fs.readFileSync(sentinel);
    const listing = (): string[] => fs.readdirSync(dirAsFile).sort();

    // 開啟：不顯示引導、不當成第一次使用（錯誤畫面屬 #25，不斷言）
    current = await launchWith(userDataDir);
    const { page } = current;
    await page.waitForTimeout(1500);
    await expectNoGuide(page, '餐點庫讀不到（非 ENOENT）時不應顯示引導');

    // 任何寫入都被拒絕
    const apiAvailable = await tryAddMealAnyWay(page, '牛肉麵');
    expect(apiAvailable, 'window.hunger.addMeal 應存在（沿用 #12 的假設）').toBe(true);

    // 資料夾與設定檔都沒有被改動，也沒有暫存檔
    expect(fs.statSync(dirAsFile).isDirectory(), 'hunger-meals.json 仍應是資料夾').toBe(true);
    expect(listing()).toEqual(['keep.txt']);
    expect(fs.readFileSync(sentinel).equals(sentinelBytes)).toBe(true);
    expect(fs.readFileSync(settingsPath(userDataDir)).equals(settingsBefore), 'hunger-settings.json 內容不得改變').toBe(true);
    expect(fs.statSync(settingsPath(userDataDir)).mtimeMs).toBe(settingsMtime);
    expect(strayEntries(userDataDir)).toEqual([]);

    // 關閉 App 後再確認一次（排除「結束時才寫入」）
    await closeOnly(current);
    current = null;
    expect(fs.statSync(dirAsFile).isDirectory()).toBe(true);
    expect(listing()).toEqual(['keep.txt']);
    expect(fs.readFileSync(sentinel).equals(sentinelBytes)).toBe(true);
    expect(fs.readFileSync(settingsPath(userDataDir)).equals(settingsBefore)).toBe(true);
    expect(strayEntries(userDataDir)).toEqual([]);
  } finally {
    cleanupError = await cleanup(current, [userDataDir]);
  }
  if (cleanupError) throw cleanupError;
});

// ----- 以下為「額外」測試（Issue 驗收測試欄沒列；見檔頭） -----

// 額外：表「中途關閉」與規則「引導中途關閉 App 不記錄，下次開啟再顯示」
test('中途關閉不記錄完成下次開啟再顯示', async () => {
  test.setTimeout(120_000);
  const dirs = [makeUserDataDir()];
  let current: Launched | null = null;
  let cleanupError: unknown;
  try {
    current = await launchReady(dirs[0]);
    await expectStep(current.page, 1);
    await clickGuide(current.page, NEXT);
    await expectStep(current.page, 2);
    // 在第 2 步直接關閉 App
    await closeOnly(current);
    current = null;

    // 下次開啟：再顯示，而且從第 1 步開始
    current = await launchReady(dirs[0]);
    await expectStep(current.page, 1);
  } finally {
    cleanupError = await cleanup(current, dirs);
  }
  if (cleanupError) throw cleanupError;
});

// 額外：規則「按「略過引導」、Esc 或「開始新增餐點」都記為已完成」中的 Esc（略過與開始新增餐點由 AC-4 涵蓋）
test('Esc 結束引導也記為已完成', async () => {
  test.setTimeout(120_000);
  const dirs = [makeUserDataDir()];
  let current: Launched | null = null;
  let cleanupError: unknown;
  try {
    current = await launchReady(dirs[0]);
    await expectStep(current.page, 1);
    await current.page.keyboard.press('Escape');
    await expect(guideSkip(current.page)).toBeHidden();
    await closeOnly(current);
    current = null;

    current = await launchReady(dirs[0]);
    await dismissAnyPopup(current.page, 1500);
    await expectNoGuide(current.page, 'Esc 結束引導後重開，不應再自動顯示引導');
  } finally {
    cleanupError = await cleanup(current, dirs);
  }
  if (cleanupError) throw cleanupError;
});

// 額外：表「引導結束後的目前時段」「引導結束後切到其他時段」與設計 §4.4 例外
test('引導結束後不為目前時段跳窗且切到其他時段仍跳窗', async () => {
  const dirs = [makeUserDataDir()];
  let current: Launched | null = null;
  let cleanupError: unknown;
  try {
    current = await launchReady(dirs[0]);
    const { page } = current;
    await expectStep(page, 1);
    const period = await currentPeriod(page);
    await skipOnboarding(page);

    // 目前時段（0 個）：沒有彈窗，頁內提示「還差 3 個」
    await expectNoPopup(page, `引導結束後不應為目前時段「${period}」跳不足彈窗`);
    await expect(page.getByText(NOT_ENOUGH_HINT, { exact: true })).toBeVisible();

    // 切到其他時段（0 個）：依 #14 規則 1 跳窗一次，標題「〇〇還不能轉盤」
    const other = LABELS.find((label) => label !== period)!;
    await tabOf(page, other).click();
    const popup = page.getByRole('dialog', { name: new RegExp(`${other}還不能轉盤`) });
    await expect(popup, `切到「${other}」應跳出「${other}還不能轉盤」`).toBeVisible();
    await popup.getByRole('button', { name: '稍後再說', exact: true }).click();
    await expect(popup).toBeHidden();
    await expect(page.getByText(`${other}的餐點`, { exact: true })).toBeVisible();
  } finally {
    cleanupError = await cleanup(current, dirs);
  }
  if (cleanupError) throw cleanupError;
});

// 額外：規則「遮罩 #1C1917 55%，聚光處不被遮罩」與設計稿 07–09（聚光在時段分頁、新增餐點按鈕、轉盤按鈕）
test('聚光處不被遮罩其餘畫面被遮罩', async () => {
  test.setTimeout(120_000);
  const dirs = [makeUserDataDir()];
  let current: Launched | null = null;
  let cleanupError: unknown;
  try {
    current = await launchReady(dirs[0]);
    const { page } = current;
    // 減少動畫：說明卡與遮罩不再有轉場，截圖才穩定
    await page.emulateMedia({ reducedMotion: 'reduce' });

    // 版面在引導顯示與結束後相同，所以目標位置只量一次（用 CSS 選擇器：引導顯示時背景可能 inert／aria-hidden）
    const tabs = union(await page.locator('[role="tab"]').evaluateAll((els) =>
      els.map((el) => {
        const r = el.getBoundingClientRect();
        return { x: r.x, y: r.y, width: r.width, height: r.height };
      }),
    ));
    const addRect = await boxOf(page.locator('button').filter({ hasText: /^[＋+]?\s*新增餐點$/ }), '新增餐點按鈕');
    const spinRect = await boxOf(page.locator('button').filter({ hasText: /^轉盤！$/ }), '轉盤！按鈕');
    const helpRect = await boxOf(page.locator('button').filter({ hasText: /^操作引導$/ }), '操作引導按鈕');
    const targets: readonly Rect[] = [tabs, addRect, spinRect];

    // 三步各截一張，再略過引導（Esc，不移動滑鼠）後截一張「沒有遮罩」的對照
    const shots: Buffer[] = [];
    for (const n of [1, 2, 3] as const) {
      await expectStep(page, n);
      await page.waitForTimeout(400);
      shots.push(await page.screenshot({ animations: 'disabled', caret: 'hide' }));
      if (n < 3) await clickGuide(page, NEXT);
    }
    await page.keyboard.press('Escape');
    await expect(guideSkip(page)).toBeHidden();
    await page.waitForTimeout(400);
    const reference = await page.screenshot({ animations: 'disabled', caret: 'hide' });

    const names = ['時段分頁', '新增餐點按鈕', '轉盤！按鈕'] as const;
    for (const [i, shot] of shots.entries()) {
      const litDiff = await meanDiff(page, shot, reference, inset(targets[i], 4));
      expect(litDiff, `第 ${i + 1} 步：聚光的「${names[i]}」不應被遮罩（與沒有引導時相同），平均差 ${litDiff.toFixed(1)}`).toBeLessThan(12);
      const dark = [
        ...targets.map((rect, j) => ({ rect, what: names[j] })).filter((_, j) => j !== i),
        { rect: helpRect, what: '操作引導按鈕' },
      ];
      for (const { rect, what } of dark) {
        const darkDiff = await meanDiff(page, shot, reference, inset(rect, 4));
        expect(darkDiff, `第 ${i + 1} 步：非聚光的「${what}」應被遮罩，平均差 ${darkDiff.toFixed(1)}`).toBeGreaterThan(40);
      }
    }
  } finally {
    cleanupError = await cleanup(current, dirs);
  }
  if (cleanupError) throw cleanupError;
});

// 額外：規則「引導狀態存在 userData 下固定檔名 hunger-settings.json…原子寫入」
test('完成引導後設定檔寫在固定檔名且沒有暫存檔', async () => {
  test.setTimeout(120_000);
  const dirs = [makeUserDataDir()];
  let current: Launched | null = null;
  let cleanupError: unknown;
  try {
    current = await launchReady(dirs[0]);
    const { page } = current;
    await expectStep(page, 1);
    // 引導進行中尚未記錄完成
    await clickGuide(page, NEXT);
    await skipOnboarding(page);

    // 完成後：userData 根目錄出現 hunger-settings.json，內容是可解析的 JSON 物件
    await expect
      .poll(() => fs.existsSync(settingsPath(dirs[0])), { message: '略過引導後應寫出 hunger-settings.json' })
      .toBe(true);
    const parsed: unknown = JSON.parse(fs.readFileSync(settingsPath(dirs[0]), 'utf8'));
    expect(parsed !== null && typeof parsed === 'object' && !Array.isArray(parsed), '設定檔應是 JSON 物件').toBe(true);
    // 原子寫入完成後沒有暫存檔殘留
    expect(strayEntries(dirs[0])).toEqual([]);

    // 關閉後再確認一次
    await closeOnly(current);
    current = null;
    expect(JSON.parse(fs.readFileSync(settingsPath(dirs[0]), 'utf8'))).toEqual(parsed);
    expect(strayEntries(dirs[0])).toEqual([]);
  } finally {
    cleanupError = await cleanup(current, dirs);
  }
  if (cleanupError) throw cleanupError;
});

// ---------- AC-15：引導中改變視窗尺寸（契約批次 qa-sync：U-07、S-2；契約 §7.10） ----------

interface Viewport {
  width: number;
  height: number;
}

function viewportOf(page: Page): Promise<Viewport> {
  return page.evaluate(() => ({ width: window.innerWidth, height: window.innerHeight }));
}

function insideViewport(rect: Rect, vp: Viewport): boolean {
  return rect.width > 0 && rect.height > 0 && rect.x >= -0.5 && rect.y >= -0.5 && rect.x + rect.width <= vp.width + 0.5 && rect.y + rect.height <= vp.height + 0.5;
}

function overlaps(a: Rect, b: Rect): boolean {
  return a.x < b.x + b.width && a.x + a.width > b.x && a.y < b.y + b.height && a.y + a.height > b.y;
}

// 兩個矩形之間的最短距離（相交時為 0）
function gapBetween(a: Rect, b: Rect): number {
  const dx = Math.max(0, Math.max(a.x - (b.x + b.width), b.x - (a.x + a.width)));
  const dy = Math.max(0, Math.max(a.y - (b.y + b.height), b.y - (a.y + a.height)));
  return Math.hypot(dx, dy);
}

// 桌面步驟 2 的聚光目標：清單標題的「新增餐點」按鈕（引導顯示時背景可能 inert，用 CSS 選擇器；結果區的「新增〇〇餐點」名稱不同，不會符合）
function listAddButton(page: Page): Locator {
  return page.locator('button').filter({ hasText: /^[＋+]?\s*新增餐點$/ });
}

// 在 main 監看 IPC（S-2「重新定位不得觸發任何 IPC」）：包住 ipcMain 已登錄的 invoke 處理器，並記錄 send 型訊息。
// 這是 Electron 45 的內部結構（ipcMain._invokeHandlers），結構不在時明確失敗而不是默默通過。安裝之後的每一次 IPC 都會記在 main 的 globalThis.__qaIpc.calls。
async function installIpcMonitor(app: ElectronApplication): Promise<void> {
  await app.evaluate(({ ipcMain }) => {
    const holder = globalThis as unknown as { __qaIpc?: { calls: string[] } };
    if (holder.__qaIpc !== undefined) return;
    const state = { calls: [] as string[] };
    holder.__qaIpc = state;
    const handlers = (ipcMain as unknown as { _invokeHandlers?: Map<string, (...args: unknown[]) => unknown> })._invokeHandlers;
    if (!(handlers instanceof Map)) throw new Error('找不到 ipcMain._invokeHandlers，無法監看 IPC（Electron 內部結構改變？）');
    for (const [channel, handler] of Array.from(handlers.entries())) {
      handlers.set(channel, (...args: unknown[]) => {
        state.calls.push(`invoke:${channel}`);
        return handler(...args);
      });
    }
    const originalEmit = ipcMain.emit.bind(ipcMain);
    ipcMain.emit = (channel: string | symbol, ...args: unknown[]): boolean => {
      if (channel !== 'newListener' && channel !== 'removeListener') state.calls.push(`send:${String(channel)}`);
      return originalEmit(channel, ...args);
    };
  });
}

async function ipcCalls(app: ElectronApplication): Promise<string[]> {
  const calls = await app.evaluate(() => (globalThis as unknown as { __qaIpc?: { calls: string[] } }).__qaIpc?.calls ?? null);
  if (calls === null) throw new Error('尚未安裝 IPC 監看（installIpcMonitor）');
  return calls;
}

// userData 根目錄中屬於 App 的項目（以 hunger- 開頭，含暫存檔）與其大小、修改時間；用來確認「沒有建立或改動」
function snapshotAppEntries(userDataDir: string): Record<string, string> {
  const result: Record<string, string> = {};
  for (const name of fs.readdirSync(userDataDir).sort()) {
    if (!name.startsWith('hunger-')) continue;
    const stat = fs.statSync(path.join(userDataDir, name));
    result[name] = `${stat.isDirectory() ? 'dir' : String(stat.size)}@${String(stat.mtimeMs)}`;
  }
  return result;
}

// AC-15（U-07、S-2）：引導顯示在第 2 步，在桌面寬度內（不跨 960）改變視窗尺寸 → 說明卡與聚光依當下版面重新定位並停在第 2 步，
// 過程中沒有任何 IPC、hunger-settings.json 沒有被建立或改動（跨 960 斷點的切換由 #28 AC-11 驗收）。
test('引導中改變視窗尺寸即時重新定位且不寫設定檔', async () => {
  test.setTimeout(180_000);
  const dirs = [makeUserDataDir()];
  let current: Launched | null = null;
  let cleanupError: unknown;
  try {
    current = await launchReady(dirs[0]);
    const { app, page } = current;
    // 減少動畫：說明卡與遮罩不再有轉場，位置與截圖才穩定
    await page.emulateMedia({ reducedMotion: 'reduce' });

    // Given 引導顯示在第 2 步（第一次使用：設定檔不存在）
    await expectStep(page, 1);
    await clickGuide(page, NEXT);
    await expectStep(page, 2);
    expect(fs.existsSync(settingsPath(dirs[0])), '前置：引導進行中尚未記錄完成，設定檔不存在').toBe(false);
    const filesBefore = snapshotAppEntries(dirs[0]);
    await installIpcMonitor(app);

    // When 我在桌面寬度內改變視窗尺寸（先縮小、再放大；兩個尺寸的內容寬都大於 960，不跨斷點）
    const sizes = [
      { width: 1000, height: 640 },
      { width: 1150, height: 700 },
    ] as const;
    const initial = {
      target: await boxOf(listAddButton(page), '清單標題的「新增餐點」按鈕'),
      card: await boxOf(guideCard(page), '說明卡'),
    };
    let target: Rect = initial.target;
    let card: Rect = initial.card;
    for (const size of sizes) {
      await applySize(app, page, { kind: 'content', width: size.width, height: size.height });
      const where = `縮放到內容區 ${size.width}×${size.height}`;
      const vp = await viewportOf(page);
      expect(vp.width, `${where}：前置條件（桌面寬度，不跨 960 斷點）`).toBeGreaterThanOrEqual(960);

      // Then 停在第 2 步（桌面步驟 2 的標題、內文與按鈕都在）
      await expectStep(page, 2);

      // 說明卡與聚光目標依當下版面：目標與說明卡都完整在可視範圍內、說明卡不蓋住目標、說明卡仍貼著目標（設計稿 08：在目標下方、間距約 30px）
      target = await boxOf(listAddButton(page), '清單標題的「新增餐點」按鈕');
      card = await boxOf(guideCard(page), '說明卡');
      expect(insideViewport(target, vp), `${where}：聚光目標應完整在可視範圍內（${JSON.stringify(target)}、視窗 ${vp.width}×${vp.height}）`).toBe(true);
      expect(insideViewport(card, vp), `${where}：說明卡應完整在可視範圍內（${JSON.stringify(card)}、視窗 ${vp.width}×${vp.height}）`).toBe(true);
      expect(overlaps(card, target), `${where}：說明卡不得蓋住聚光目標（卡 ${JSON.stringify(card)}、目標 ${JSON.stringify(target)}）`).toBe(false);
      expect(gapBetween(card, target), `${where}：說明卡應跟著目標重新定位（卡 ${JSON.stringify(card)}、目標 ${JSON.stringify(target)}；縮放前卡 ${JSON.stringify(initial.card)}、目標 ${JSON.stringify(initial.target)}）`).toBeLessThanOrEqual(64);

      // 沒有任何 IPC 呼叫、沒有建立或改動 hunger-settings.json（檔案在動作完成後至少觀察 1 秒，契約 §8.4）
      await page.waitForTimeout(1000);
      expect(await ipcCalls(app), `${where}：縮放過程不得有任何 IPC 呼叫`).toEqual([]);
      expect(fs.existsSync(settingsPath(dirs[0])), `${where}：不得建立 ${SETTINGS_FILE}`).toBe(false);
      expect(snapshotAppEntries(dirs[0]), `${where}：資料目錄中 App 的檔案不得新增或改動`).toEqual(filesBefore);
      expect(strayEntries(dirs[0]), `${where}：不得有暫存檔殘留`).toEqual([]);
    }

    // 聚光（4 塊遮罩圍出）也跟著新版面：最後一個尺寸下，聚光目標不被遮罩，其餘（時段分頁、轉盤！、操作引導）被遮罩。
    // 引導顯示中截一張，Esc 結束引導後（不動滑鼠、同一視窗尺寸）再截一張當「沒有遮罩」的對照（此後才寫設定檔，前面的檔案斷言已完成）。
    const vp = await viewportOf(page);
    const tabs = union(await page.locator('[role="tab"]').evaluateAll((els) =>
      els.map((el) => {
        const r = el.getBoundingClientRect();
        return { x: r.x, y: r.y, width: r.width, height: r.height };
      }),
    ));
    const spinRect = await boxOf(page.locator('button').filter({ hasText: /^轉盤！$/ }), '轉盤！按鈕');
    const helpRect = await boxOf(page.locator('button').filter({ hasText: /^操作引導$/ }), '操作引導按鈕');
    await page.waitForTimeout(400);
    const withGuide = await page.screenshot({ animations: 'disabled', caret: 'hide' });
    await page.keyboard.press('Escape');
    await expect(guideSkip(page)).toBeHidden();
    await page.waitForTimeout(400);
    const reference = await page.screenshot({ animations: 'disabled', caret: 'hide' });
    const targetAfter = await boxOf(listAddButton(page), '清單標題的「新增餐點」按鈕');
    expect(Math.abs(targetAfter.x - target.x) + Math.abs(targetAfter.y - target.y), `結束引導後版面位置不應改變（引導中 ${JSON.stringify(target)}、結束後 ${JSON.stringify(targetAfter)}）`).toBeLessThanOrEqual(2);

    const litDiff = await meanDiff(page, withGuide, reference, inset(target, 4));
    expect(litDiff, `縮放後第 2 步：聚光的「新增餐點」按鈕不應被遮罩（與沒有引導時相同），平均差 ${litDiff.toFixed(1)}`).toBeLessThan(12);
    const darkCandidates = [
      { what: '時段分頁', rect: tabs },
      { what: '「轉盤！」按鈕', rect: spinRect },
      { what: '「操作引導」按鈕', rect: helpRect },
    ].filter(({ rect }) => insideViewport(rect, vp) && !overlaps(rect, card));
    expect(darkCandidates.length, '應至少有一個落在畫面內且不被說明卡蓋住的非聚光元素可比對').toBeGreaterThan(0);
    for (const { what, rect } of darkCandidates) {
      const darkDiff = await meanDiff(page, withGuide, reference, inset(rect, 4));
      expect(darkDiff, `縮放後第 2 步：非聚光的${what}應被遮罩，平均差 ${darkDiff.toFixed(1)}`).toBeGreaterThan(40);
    }
  } finally {
    cleanupError = await cleanup(current, dirs);
  }
  if (cleanupError) throw cleanupError;
});

// 額外：表「設定檔損毀、餐點庫空」（followups Q-12；契約 §2.2 空陣列種子、§2.3.2 損毀＝視為引導未完成、§2.3.3 完成時覆寫損毀檔）
test('設定檔損毀且餐點庫為空時顯示引導且餐點庫不受影響', async () => {
  test.setTimeout(180_000);
  const corruptions = [
    { what: '設定檔非 JSON（被截斷）', text: CORRUPT_SETTINGS_TEXT },
    { what: '設定檔是合法 JSON 但不是物件', text: NON_OBJECT_SETTINGS_TEXT },
  ];
  const dirs = corruptions.map(() => makeUserDataDir());
  let current: Launched | null = null;
  let cleanupError: unknown;
  try {
    for (const [index, { what, text }] of corruptions.entries()) {
      const userDataDir = dirs[index];
      // 準備：餐點庫檔存在、是空陣列種子（§9.3 的 meals: []，onboarding 'show' 不寫設定檔）；啟動前把設定檔寫成損毀內容
      current = await launchApp({
        userDataDir,
        meals: [],
        onboarding: 'show',
        beforeLaunch: (dir) => fs.writeFileSync(settingsPath(dir), text),
      });
      const { page } = current;
      const mealsBefore = readBytes(mealsPath(userDataDir));
      const settingsBefore = readBytes(settingsPath(userDataDir));
      expect(mealsBefore, `${what}：餐點庫檔應已存在（空陣列種子）`).not.toBeNull();
      expect(settingsBefore!.toString('utf8'), `${what}：設定檔應是準備好的損毀內容`).toBe(text);

      // 開啟：不出現錯誤畫面、視為引導未完成而顯示第 1 步；餐點庫是空的（四個時段都是 0）
      await expectNoErrorScreen(page, `${what}：不應出現錯誤畫面`);
      await expectStep(page, 1);
      await expect(page.locator('[role="tab"]'), `${what}：應是主畫面的四個時段分頁`).toHaveCount(4);
      for (const label of LABELS) expect(await badgeCount(page, label), `${what}：${label}應沒有餐點`).toBe(0);

      // 顯示引導本身不寫檔：餐點庫與損毀的設定檔位元組都不變，也沒有暫存檔（契約 §8.4：檔案至少觀察 1 秒）
      await page.waitForTimeout(1000);
      expect(readBytes(mealsPath(userDataDir))!.equals(mealsBefore!), `${what}：顯示引導不得改寫餐點庫`).toBe(true);
      expect(readBytes(settingsPath(userDataDir))!.equals(settingsBefore!), `${what}：引導尚未結束，設定檔不得被改寫`).toBe(true);
      expect(strayEntries(userDataDir)).toEqual([]);

      // 略過引導：損毀的設定檔被合法的「已完成」紀錄直接覆寫（§2.3.3）；餐點庫仍逐位元組相同
      await skipOnboarding(page);
      await expect
        .poll(() => readBytes(settingsPath(userDataDir))!.equals(settingsBefore!), { message: `${what}：完成引導後設定檔應被改寫` })
        .toBe(false);
      expect(
        JSON.parse(fs.readFileSync(settingsPath(userDataDir), 'utf8')) as unknown,
        `${what}：設定檔應符合契約 §2.3`,
      ).toEqual({ version: 1, onboardingCompleted: true });
      expect(readBytes(mealsPath(userDataDir))!.equals(mealsBefore!), `${what}：完成引導不得改寫餐點庫`).toBe(true);
      expect(strayEntries(userDataDir)).toEqual([]);

      // 重開：不再顯示引導，餐點庫仍是空的
      await closeOnly(current);
      current = null;
      current = await launchReady(userDataDir);
      await dismissAnyPopup(current.page, 1500);
      await expectNoErrorScreen(current.page, `${what}：重開後不應出現錯誤畫面`);
      await expectNoGuide(current.page, `${what}：完成後重開不應再顯示引導`);
      for (const label of LABELS) expect(await badgeCount(current.page, label), `${what}：重開後${label}應沒有餐點`).toBe(0);
      expect(readBytes(mealsPath(userDataDir))!.equals(mealsBefore!), `${what}：重開後餐點庫仍不變`).toBe(true);
      await closeOnly(current);
      current = null;
    }
  } finally {
    cleanupError = await cleanup(current, dirs);
  }
  if (cleanupError) throw cleanupError;
});
