// QA 驗收測試：Issue #22 AC-1、AC-3 至 AC-13（十二條 integration；AC-2 為單元測試，見 tests/acceptance/unit/maps-url.test.ts），另加四個「額外」測試
// （Issue 現行 AC-14 ＝「名稱含空格與符號時點擊結果的網址正確」，即下列第一個額外測試；原 AC-14「窄版開地圖失敗提示不蓋住結果卡」已依 Q-19／A-02＝A 搬到 #28 的 narrow-screens.spec.ts）
// 依據：Issue #22「規則或規格」「錯誤與邊界情境」「驗收條件」「驗收測試」；
//       設計稿 docs/design/exports/04、25、52、29、01、03a 與 docs/design/README.md §4.2 停下後第 4 點、§4.3、§8.3「對話框」最後兩點、§8.4；
//       PRD v0.8.1 §6 F9、§7「對外連線」「離線」；資安 docs/security/2026-12-16-pr-pm-docs.md 第 3 節（SEC-A #1、#2、#4）、SEC-C #4、#5。
//
// 額外測試（Issue 驗收測試欄沒列，但「規則或規格」或「錯誤與邊界情境」表有寫；之後由 Spec 補進驗收欄，名稱已照 Issue 命名風格取好）：
//   - 名稱含空格與符號時點擊結果的網址正確          （表：「空格與符號」「A&W 漢堡#1」；AC-2 只驗純函式，這條驗畫面到 openExternal 的整條路）
//   - 關閉錯誤提示後結果卡仍可再點                  （表：「關閉錯誤提示」）
//   - 開啟失敗只顯示固定文字且不寫入地圖紀錄          （規則：「錯誤提示只用上述固定文字，不顯示 error.message」SEC-C #4；「開啟失敗時不寫入地圖開啟紀錄」G8）
//   - preload 不暴露通用的剪貼簿與外部開啟 API       （規則：「不暴露通用的剪貼簿讀寫 API，也不提供讀取剪貼簿」SEC-C #5；資安約束：renderer 不得直接開外部網址）
//   未測的表列情境：「無預設瀏覽器」（Issue 自己寫明視為系統行為，失敗路徑以替換 shell.openExternal 驗證，即 AC-7）；
//   「開啟後寫入地圖開啟紀錄」屬 #23。地圖紀錄檔 hunger-map-log.json 的結構 Issue 沒有定義，本檔只檢查「檔案內容不含該餐點名稱」。
//
// 啟動方式（契約 §9，followups Q-02）：所有測試只經由 launchWithMeals() 啟動並準備初始狀態；
//   launchWithMeals() 把依建立順序排列的 { name, periods }[] 當成種子（§9.3），引導以「已完成」種子寫入，
//   交給共用模組 support/hunger-app.ts 的 launchApp(plan) 啟動（開啟時的不足彈窗與時段切換都由共用模組處理）。
//   本檔驗收的是開啟地圖，餐點的前置狀態不再經畫面新增（AC-8 等測試需要的「新增」操作本身仍走畫面）。
//
// 攔截 shell.openExternal（Issue #10「故障注入與環境模擬」與本 Issue「規則或規格」）：
//   以 `electronApp.evaluate` 在 main process 把 `shell.openExternal` 換成記錄器（只記錄 url 字串，不真的開瀏覽器）；
//   記錄放在 main 的 globalThis.__qaMaps。模式 'success'：回傳成功；模式 'fail'：丟出錯誤（等同真實的 openExternal 回報失敗，Promise reject）。
//   契約：main 必須在呼叫當下經由 `shell` 模組物件呼叫（不可在載入時解構成區域變數），否則替換無效，測試會因為沒有記錄到呼叫而失敗。
//   所有測試一律先替換再操作，絕不讓 App 真的叫起瀏覽器。
//
// 轉盤結果是隨機的。本檔的處理方式（契約 §4.4、followups Q-18＝A-01 的 B）：
//   - 需要特定結果的測試（要求「牛肉麵」、或名稱含符號的餐點）：以共用模組的 forceNextResult(page, k, n) 把 Math.random 替換成
//     回傳 (k + 0.5) / n 後只轉一次（k 為 0 起算、依建立順序的扇區，n 為該時段的餐點數）；spinForced() 另外斷言轉出的名稱。
//   - 不需要特定結果的測試：依實際轉出的結果「動態」決定要斷言的名稱，不會機率性失敗。
//   - 轉盤用減少動畫（page.emulateMedia({ reducedMotion: 'reduce' })），結果在按下後立即出現；AC-4、AC-11 需要看到「轉動中」與「停下後」，
//     所以用一般動畫（'no-preference'，約 3 秒；啟動時一律明確設為一般動畫，不受執行機器的系統設定影響）。
//
// 假設（Issue 未明確定義，採最保守寫法；見 QA 回報的「契約缺口」）：
//  - 時段分頁沿用 #11（role 為 tab、面板標題「〇〇的餐點」）；新增餐點沿用 #12（dialog「新增餐點」、textbox「餐點名稱」、時段 checkbox、
//    button「＋ 新增」）；「轉盤！／轉動中…／再轉一次」按鈕沿用 #13，未轉過的佔位文字「還沒有結果」沿用 #13／#20；
//    編輯入口「編輯 X」、dialog「編輯餐點」、button「✓ 儲存」沿用 #16；刪除入口「刪除 X」、dialog「刪除「X」？」、button「刪除」沿用 #17；
//    不足彈窗（dialog 名稱含「〇〇還不能轉盤」或「〇〇只剩 K 個餐點」、按鈕「稍後再說」）沿用 #14／#20；首次引導的「略過引導」沿用 #21。
//  - 結果卡的 Maps 點擊區＝role 為 button、aria-label 為「在 Google Maps 搜尋 名稱」的元素（Issue「結果卡點擊區」；沿用 #20 的假設），文字含「〇〇就吃」。
//    本檔讀取結果只看這個按鈕，不讀 aria-live 區域（#13 G3 提醒：Maps 文字若進同一個 aria-live 會與 #13 的朗讀判讀衝突）。
//    「沒有可點擊的結果」＝畫面上（對話框以外）名稱或文字含「Google Maps」的 button、a、role=button、role=link 元素數量為 0。
//  - 開啟失敗提示＝role 為 alert 且文字含「無法開啟瀏覽器搜尋 Google Maps」的元素；其中有 button「複製餐點名稱」（按下後文字含「已複製」）與「關閉」。
//    「角色為 alert 的元素」可能是常駐的空區域，所以判斷「沒有錯誤」一律看「文字不為空的 alert」。
//  - id 不存在的固定文字「找不到這個餐點，請再轉一次」（Issue 暫定值，待 UI/UX 確認；若 UI/UX 改文字，本檔要同步改）；該提示不提供「複製餐點名稱」。
//  - preload 開地圖 API：`window.hunger.openMaps(id, period)`（位置參數：餐點 id、時段 id）。Issue 只寫「以結果的餐點 id 與所屬時段開啟地圖」，
//    方法名稱與參數形式沒有定義，沿用 #12／#16／#17／#18 的作法（`window.hunger.<動詞>(id, …)` 位置參數）；時段 id 沿用 #10 `periodAt` 的四個值
//    breakfast／lunch／dinner／latenight。測試只斷言「不得呼叫 openExternal」，不斷言拒絕的表現方式（回傳、reject 都可以），並以同一個 API
//    送出合法請求作為對照組（證明方法名稱與簽章沒有猜錯，也證明拒絕不是因為 API 壞掉）。
//  - 餐點 id：不假設資料檔結構，取「JSON 內含該名稱字串值、且有 id 欄位的物件」的 id（沿用 #17 的作法）。刪除用 `window.hunger.deleteMeal(id)`（沿用 #17）。
//  - 「結果卡尚未更新前餐點已被刪除」（AC-13 的畫面部分）：在同一個 renderer 呼叫序列內先以 preload 直接刪除餐點、再對「舊的結果按鈕」送出點擊，
//    製造過期的結果卡（renderer 的畫面狀態沒有經過 App 自己的刪除流程更新）。若 App 的實作讓畫面在刪除回應之前就同步更新（舊按鈕已脫離畫面），
//    則這個情境無法製造，測試改為斷言「結果卡已清除、沒有任何開啟或錯誤」，不視為失敗（缺口，見回報）。
//  - 剪貼簿：`electronApp.evaluate` 讀寫 main 的 `clipboard`（Issue #10「故障注入與環境模擬」）；測試先寫入哨兵字串，確認複製是按下按鈕後才發生。
//  - 離線：`session.defaultSession.enableNetworkEmulation({ offline: true })`（Issue #10 W-3；與 #13 同一手段）。
//  - 焦點：以 document.activeElement 判斷；「再轉一次」以按鈕文字判斷。
import * as fs from 'node:fs';
import * as path from 'node:path';
import { expect, test } from '@playwright/test';
import type { ElectronApplication, Locator, Page } from '@playwright/test';
import { OPEN_FAIL_MESSAGE, closeApp, fakeOpenExternal, forceNextResult, launchApp } from './support/hunger-app';
import type { Label, Launched, MealSeed, OpenMode } from './support/hunger-app';

const SPIN = '轉盤！';
const RESPIN = '再轉一次';
const SPINNING = '轉動中…';
const PLACEHOLDER = '還沒有結果';
const MEALS_FILE = 'hunger-meals.json';
const MAP_LOG_FILE = 'hunger-map-log.json';

const MAPS_PREFIX = 'https://www.google.com/maps/search/?api=1&query=';
const BEEF = '牛肉麵';
const BEEF_URL = 'https://www.google.com/maps/search/?api=1&query=%E7%89%9B%E8%82%89%E9%BA%B5';

const FAIL_TITLE = '無法開啟瀏覽器搜尋 Google Maps';
const FAIL_BODY = '可以複製餐點名稱，自己貼到地圖或搜尋引擎。這次不會記錄為「查過地圖」。';
const COPY = '複製餐點名稱';
const COPIED = '已複製';
const CLOSE = '關閉';
const NOT_FOUND_TEXT = '找不到這個餐點，請再轉一次';
// 模擬 openExternal 失敗時丟出的錯誤訊息（共用模組的 fakeOpenExternal 'fail' 模式使用）：App 不可把它顯示在畫面上（SEC-C #4）
const FAIL_MESSAGE = OPEN_FAIL_MESSAGE;
const CLIPBOARD_SENTINEL = 'QA-CLIPBOARD-SENTINEL';

interface Size {
  width: number;
  height: number;
}
const WIDE: Size = { width: 1280, height: 800 };

const LUNCH = [BEEF, '滷肉飯', '排骨飯'] as const;

// 每個餐點只勾同一個時段
function only(label: Label, names: readonly string[]): MealSeed[] {
  return names.map((name) => ({ name, periods: [label] }));
}

// ---------- 啟動與準備初始狀態（唯一入口） ----------

interface LaunchPlan {
  // 依建立順序排列的餐點（建立時間順序＝清單順序）
  meals: readonly MealSeed[];
  // 視窗內容區尺寸；預設 1280×800
  size?: Size;
  // 啟動完成後停在哪個時段；預設為第一個餐點的第一個時段（沒有餐點、也沒指定時不切換）
  tab?: Label;
  // 沿用既有的 userData 目錄；不指定就建立全新的暫存目錄
  userDataDir?: string;
}

// 啟動 App 並準備初始狀態（與 #16–#21 的 launchWithMeals 同形）：餐點與「引導已完成」都以種子寫入，經共用 launchApp(plan) 啟動。
async function launchWithMeals(plan: LaunchPlan): Promise<Launched> {
  const size = plan.size ?? WIDE;
  return launchApp({
    meals: plan.meals,
    tab: plan.tab,
    userDataDir: plan.userDataDir,
    size: { kind: 'content', width: size.width, height: size.height },
  });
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

// ---------- 分頁 ----------

function tabOf(page: Page, label: Label): Locator {
  return page.locator('[role="tab"]').filter({ hasText: label });
}

// 切到指定時段；若跳出不足彈窗就關掉（不論這次開啟是否跳過）
async function selectTab(page: Page, label: Label): Promise<void> {
  await tabOf(page, label).click();
  await dismissAnyPopup(page);
  await expect(page.getByText(`${label}的餐點`, { exact: true })).toBeVisible();
}

// ---------- 表單：新增、編輯、刪除 ----------

function editDialogOf(page: Page): Locator {
  return page.getByRole('dialog', { name: '編輯餐點' });
}

function nameInput(dialog: Locator): Locator {
  return dialog.getByRole('textbox', { name: '餐點名稱' });
}

function saveEditButton(dialog: Locator): Locator {
  return dialog.getByRole('button', { name: /^[✓✔]?\s*儲存$/ });
}

// 把某個餐點改名並儲存成功（餐點必須在目前時段的清單中）
async function renameMeal(page: Page, name: string, newName: string): Promise<void> {
  await page.getByRole('button', { name: `編輯 ${name}`, exact: true }).click();
  const dialog = editDialogOf(page);
  await expect(dialog).toBeVisible();
  await nameInput(dialog).fill(newName);
  const save = saveEditButton(dialog);
  await expect(save).toBeEnabled();
  await save.click();
  await expect(dialog).toBeHidden();
}

// 刪除某個餐點並確認成功（確認框關閉才算完成；之後可能跳出不足彈窗，由呼叫端處理）
async function deleteMeal(page: Page, name: string): Promise<void> {
  await page.getByRole('button', { name: `刪除 ${name}`, exact: true }).click();
  const dialog = page.getByRole('dialog', { name: `刪除「${name}」？` });
  await expect(dialog).toBeVisible();
  await dialog.getByRole('button', { name: '刪除', exact: true }).click();
  await expect(dialog).toBeHidden();
}

// ---------- 轉盤與結果 ----------

interface MealResult {
  label: string;
  name: string;
}

// 讀取結果卡上「可點擊的結果」（Maps 點擊區，見檔頭假設）；沒有就回傳 null。對話框內的按鈕不算。
async function readResult(page: Page): Promise<MealResult | null> {
  return page.evaluate(() => {
    for (const button of Array.from(document.querySelectorAll('button'))) {
      if (button.closest('[role="dialog"], dialog') !== null) continue;
      if (button.getClientRects().length === 0) continue;
      const match = /^在 Google Maps 搜尋 (.+)$/s.exec(button.getAttribute('aria-label') ?? '');
      if (match === null) continue;
      const labelMatch = /(早餐|午餐|晚餐|宵夜)就吃/.exec(button.textContent ?? '');
      return { label: labelMatch === null ? '' : labelMatch[1], name: match[1].trim() };
    }
    return null;
  });
}

// 畫面上「可點擊開啟地圖的元素」數量（見檔頭假設）
async function mapsTargetCount(page: Page): Promise<number> {
  return page.evaluate(
    () =>
      Array.from(document.querySelectorAll('button, a, [role="button"], [role="link"]')).filter((element) => {
        if (element.closest('[role="dialog"], dialog') !== null) return false;
        if (element.getClientRects().length === 0) return false;
        return /Google Maps/.test(`${element.getAttribute('aria-label') ?? ''} ${element.textContent ?? ''}`);
      }).length,
  );
}

function mapsButton(page: Page, name: string): Locator {
  return page.getByRole('button', { name: `在 Google Maps 搜尋 ${name}`, exact: true });
}

function spinOrRespin(page: Page): Locator {
  return page.getByRole('button', { name: /^(轉盤！|再轉一次)$/ });
}

// 用減少動畫轉一次：結果在按下後立即出現（等 250ms 讓淡入結束後再讀）。回傳轉出的結果。
async function spinOnce(page: Page): Promise<MealResult> {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const button = spinOrRespin(page);
  await expect(button).toBeEnabled();
  await button.click();
  await expect.poll(() => readResult(page), { timeout: 3000, message: '轉盤停下後結果卡應有可點擊的結果' }).not.toBeNull();
  await page.waitForTimeout(250);
  const shown = await readResult(page);
  if (shown === null) throw new Error('結果卡上沒有可點擊的結果');
  return shown;
}

// 指定結果轉一次：目前時段共 n 個餐點、要轉到第 k 個（0 起算、依建立順序，契約 §2.2.3、§4.4.3）；
// 轉出的名稱必須是 expectedName（依種子順序算出的那個餐點）。
async function spinForced(page: Page, k: number, n: number, expectedName: string): Promise<MealResult> {
  await forceNextResult(page, k, n);
  const result = await spinOnce(page);
  expect(result.name, `指定第 ${k + 1}／${n} 個，應轉出「${expectedName}」`).toBe(expectedName);
  return result;
}

// 午餐三個餐點、轉到「牛肉麵」（建立順序第 1 個）的標準起手式
async function launchLunchAtBeef(): Promise<Launched> {
  const launched = await launchWithMeals({ meals: only('午餐', LUNCH), tab: '午餐' });
  try {
    await spinForced(launched.page, 0, LUNCH.length, BEEF);
  } catch (error) {
    await closeApp(launched);
    throw error;
  }
  return launched;
}

// ---------- 替換 shell.openExternal、剪貼簿、離線（皆在 main process） ----------

// 切換成功／失敗模式（記錄保留）
async function setOpenMode(app: ElectronApplication, mode: OpenMode): Promise<void> {
  await app.evaluate((_electron, m) => {
    const g = globalThis as unknown as { __qaMaps?: { mode: string } };
    if (g.__qaMaps === undefined) throw new Error('尚未替換 shell.openExternal');
    g.__qaMaps.mode = m;
  }, mode);
}

// 到目前為止傳給 shell.openExternal 的網址
async function openCalls(app: ElectronApplication): Promise<string[]> {
  return app.evaluate(() => {
    const g = globalThis as unknown as { __qaMaps?: { calls: string[] } };
    return [...(g.__qaMaps?.calls ?? [])];
  });
}

async function readClipboard(app: ElectronApplication): Promise<string> {
  return app.evaluate(({ clipboard }) => clipboard.readText());
}

async function writeClipboard(app: ElectronApplication, text: string): Promise<void> {
  await app.evaluate(({ clipboard }, value) => {
    clipboard.writeText(value);
  }, text);
}

// ---------- 資料檔 ----------

function readMealsJson(userDataDir: string): unknown {
  const file = path.join(userDataDir, MEALS_FILE);
  return fs.existsSync(file) ? (JSON.parse(fs.readFileSync(file, 'utf8')) as unknown) : null;
}

// 找出名稱為 name 的餐點的 id：JSON 內某個物件，字串值含 name 且有 id 欄位（不假設資料結構）
function findMealId(json: unknown, name: string): unknown {
  const stack: unknown[] = [json];
  while (stack.length > 0) {
    const value = stack.pop();
    if (Array.isArray(value)) {
      stack.push(...(value as unknown[]));
    } else if (value !== null && typeof value === 'object') {
      const record = value as Record<string, unknown>;
      if ('id' in record && Object.values(record).includes(name)) return record.id;
      stack.push(...Object.values(record));
    }
  }
  return undefined;
}

// 地圖開啟紀錄檔（#23）沒有出現該餐點名稱：檔案不存在，或內容不含名稱（結構 Issue 未定義，只比對 UTF-8 位元組）
function expectNoMapRecord(userDataDir: string, name: string, where: string): void {
  const file = path.join(userDataDir, MAP_LOG_FILE);
  if (!fs.existsSync(file)) return;
  const content = fs.readFileSync(file);
  expect(content.includes(Buffer.from(name, 'utf8')), `${where}：地圖開啟紀錄不應含有「${name}」`).toBe(false);
}

// 寫入基準（AC-13，S-1「清掉結果卡不得呼叫任何寫入類 IPC」）：契約沒有定義 IPC 通道名稱，所以以「效果」驗證——
// userData 根目錄中 App 的項目（以 hunger- 開頭，含暫存檔與地圖開啟紀錄）的大小與修改時間，加上餐點庫的位元組。
// 任何寫入（餐點庫、設定檔、地圖開啟紀錄，含改寫成相同內容）都會改變修改時間或新增項目。
interface WriteBaseline {
  entries: Record<string, string>;
  meals: string | null;
}

function writeBaseline(userDataDir: string): WriteBaseline {
  const entries: Record<string, string> = {};
  for (const name of fs.readdirSync(userDataDir).sort()) {
    if (!name.startsWith('hunger-')) continue;
    const stat = fs.statSync(path.join(userDataDir, name));
    entries[name] = `${stat.isDirectory() ? 'dir' : String(stat.size)}@${String(stat.mtimeMs)}`;
  }
  const mealsFile = path.join(userDataDir, MEALS_FILE);
  return { entries, meals: fs.existsSync(mealsFile) ? fs.readFileSync(mealsFile).toString('base64') : null };
}

// ---------- 呼叫 preload API（見檔頭假設） ----------

interface ApiCall {
  available: boolean;
  outcome: 'returned' | 'rejected' | 'none';
}

// renderer 直接呼叫 window.hunger.<method>(...args)；available 為 false 表示 preload 沒有這個方法
async function callHunger(page: Page, method: string, args: unknown[]): Promise<ApiCall> {
  return page.evaluate(
    async (input) => {
      const hunger = (window as unknown as { hunger?: Record<string, unknown> }).hunger;
      const fn = hunger?.[input.method];
      if (typeof fn !== 'function') return { available: false, outcome: 'none' as const };
      try {
        await (fn as (...a: unknown[]) => unknown).call(hunger, ...input.args);
        return { available: true, outcome: 'returned' as const };
      } catch {
        return { available: true, outcome: 'rejected' as const };
      }
    },
    { method, args },
  );
}

// ---------- 開啟失敗提示 ----------

// 文字不為空的 alert（常駐的空 alert 區域不算）
async function alertTexts(page: Page): Promise<string[]> {
  return page.evaluate(() =>
    Array.from(document.querySelectorAll('[role="alert"]'))
      .map((element) => (element.textContent ?? '').trim())
      .filter((text) => text !== ''),
  );
}

function failAlert(page: Page): Locator {
  return page.getByRole('alert').filter({ hasText: FAIL_TITLE });
}

function squash(text: string): string {
  return text.replace(/\s+/g, '');
}

// 點擊目前的結果（名稱已知）；成功或失敗取決於目前的 openExternal 模式
async function clickResult(page: Page, name: string): Promise<void> {
  await mapsButton(page, name).click();
}

// ---------- 測試 ----------

test('點擊結果以正確網址開啟 Google Maps', async () => {
  // AC-1：Given 轉盤結果顯示「牛肉麵」，When 我點擊結果，Then 以 shell.openExternal 開啟 BEEF_URL
  const launched = await launchLunchAtBeef();
  let cleanupError: unknown;
  try {
    const { app, page } = launched;
    await fakeOpenExternal(app, 'success');
    expect(await openCalls(app), '點擊前不應有任何開啟').toEqual([]);

    await clickResult(page, BEEF);
    await expect.poll(() => openCalls(app), { message: '應以 shell.openExternal 開啟地圖' }).toEqual([BEEF_URL]);

    // 只呼叫一次：多等一下確認沒有重複呼叫
    await page.waitForTimeout(500);
    expect(await openCalls(app)).toEqual([BEEF_URL]);
  } finally {
    cleanupError = await closeApp(launched);
  }
  if (cleanupError) throw cleanupError;
});

test('開地圖不在 App 視窗內且 App 可繼續使用', async () => {
  // AC-3：透過系統預設瀏覽器（shell.openExternal）開啟，App 視窗網址不變、沒有開出新的 App 視窗，App 仍停在原畫面可繼續轉盤
  const launched = await launchLunchAtBeef();
  let cleanupError: unknown;
  try {
    const { app, page } = launched;
    await fakeOpenExternal(app, 'success');

    const newWindows: string[] = [];
    app.on('window', (w) => newWindows.push(w.url()));
    const urlBefore = page.url();
    const tabBefore = await page.getByText(/^(早餐|午餐|晚餐|宵夜)的餐點$/).textContent();

    await clickResult(page, BEEF);
    await expect.poll(() => openCalls(app)).toEqual([BEEF_URL]);

    // 負向斷言：讓「若有被放行就會發生」的非同步事件有時間發生
    await page.waitForTimeout(1000);
    expect(newWindows, '不得開出新視窗').toEqual([]);
    expect(app.windows()).toHaveLength(1);
    const windowCount = await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().length);
    expect(windowCount, 'Electron 實際的視窗數').toBe(1);
    expect(page.url(), 'App 視窗網址不變').toBe(urlBefore);
    expect(await page.getByText(/^(早餐|午餐|晚餐|宵夜)的餐點$/).textContent(), 'App 仍停在原畫面（同一個時段）').toBe(tabBefore);
    expect(await readResult(page), '結果卡仍在').toEqual({ label: '午餐', name: BEEF });
    expect(await alertTexts(page), '沒有任何錯誤提示').toEqual([]);

    // App 仍可繼續轉盤
    const next = await spinOnce(page);
    expect(LUNCH).toContain(next.name);
    expect(await openCalls(app), '轉盤本身不會開啟地圖').toEqual([BEEF_URL]);
    expect(app.windows()).toHaveLength(1);
  } finally {
    cleanupError = await closeApp(launched);
  }
  if (cleanupError) throw cleanupError;
});

test('未轉或轉動中沒有可點擊的結果', async () => {
  // AC-4：Given 轉盤尚未轉過或正在轉動，When 我查看結果區，Then 沒有可點擊開啟地圖的元素
  const launched = await launchWithMeals({ meals: only('午餐', LUNCH), tab: '午餐' });
  let cleanupError: unknown;
  try {
    const { app, page } = launched;
    await fakeOpenExternal(app, 'success');

    // 未轉過：虛線佔位，沒有可點擊的元素
    await expect(page.getByText(PLACEHOLDER, { exact: true })).toBeVisible();
    expect(await mapsTargetCount(page), '未轉過：沒有可點擊開啟地圖的元素').toBe(0);
    expect(await readResult(page)).toBeNull();
    const placeholderClickable = await page
      .getByText(PLACEHOLDER, { exact: true })
      .evaluate((element) => element.closest('button, a, [role="button"], [role="link"]') !== null);
    expect(placeholderClickable, '佔位文字本身不是可點擊的元素').toBe(false);

    // 轉動中（一般動畫約 3 秒）：按鈕變「轉動中…」，結果區仍沒有可點擊的元素
    await page.getByRole('button', { name: SPIN, exact: true }).click();
    await expect(page.getByRole('button', { name: SPINNING, exact: true })).toBeVisible();
    expect(await mapsTargetCount(page), '轉動中：沒有可點擊開啟地圖的元素').toBe(0);
    await page.waitForTimeout(700);
    await expect(page.getByRole('button', { name: SPINNING, exact: true })).toBeVisible();
    expect(await mapsTargetCount(page), '轉動中（約 0.7 秒後）：沒有可點擊開啟地圖的元素').toBe(0);

    // 停下後出現可點擊的結果（對照組：證明上面的 0 不是因為元素定位錯誤）
    await expect.poll(() => mapsTargetCount(page), { timeout: 8000, message: '停下後應有可點擊的結果' }).toBe(1);
    const first = await readResult(page);
    expect(first).not.toBeNull();

    // 再轉一次：轉動中結果區又是不可點的佔位（設計稿 03a：未轉／轉動中為虛線框）
    await page.getByRole('button', { name: RESPIN, exact: true }).click();
    await expect(page.getByRole('button', { name: SPINNING, exact: true })).toBeVisible();
    expect(await mapsTargetCount(page), '再轉一次的轉動中：沒有可點擊開啟地圖的元素').toBe(0);
    await expect.poll(() => mapsTargetCount(page), { timeout: 8000, message: '再次停下後應有可點擊的結果' }).toBe(1);

    expect(await openCalls(app), '整個過程沒有開啟地圖').toEqual([]);
  } finally {
    cleanupError = await closeApp(launched);
  }
  if (cleanupError) throw cleanupError;
});

test('離線時開地圖視為成功且不卡住', async () => {
  // AC-5：Given 電腦沒有連網且 shell.openExternal 成功，When 我點擊結果，Then App 不卡住、不顯示錯誤，視為開啟成功
  const launched = await launchLunchAtBeef();
  let cleanupError: unknown;
  try {
    const { app, page } = launched;
    await fakeOpenExternal(app, 'success');
    await app.evaluate(({ session }) => {
      session.defaultSession.enableNetworkEmulation({ offline: true });
    });

    await clickResult(page, BEEF);
    await expect.poll(() => openCalls(app), { message: '離線時仍以 shell.openExternal 開啟地圖' }).toEqual([BEEF_URL]);

    // 沒有錯誤提示（失敗提示若會出現，在點擊後很快就出現；多等一下再確認）
    await page.waitForTimeout(800);
    expect(await alertTexts(page), '離線也不顯示任何錯誤').toEqual([]);
    await expect(page.getByText(FAIL_TITLE)).toHaveCount(0);
    await expect(page.getByText(NOT_FOUND_TEXT)).toHaveCount(0);
    expect(await readResult(page), '結果卡仍在').toEqual({ label: '午餐', name: BEEF });

    // App 不卡住：仍可繼續轉盤、再點一次仍成功
    const next = await spinOnce(page);
    expect(LUNCH).toContain(next.name);
    await clickResult(page, next.name);
    await expect
      .poll(() => openCalls(app), { message: '離線時第二次點擊也成功' })
      .toEqual([BEEF_URL, MAPS_PREFIX + encodeURIComponent(next.name)]);
    expect(await alertTexts(page)).toEqual([]);
  } finally {
    cleanupError = await closeApp(launched);
  }
  if (cleanupError) throw cleanupError;
});

test('除了 Google Maps 網址沒有其他對外行為', async () => {
  // AC-6：Given 我使用 App 並點擊結果，When 觀察 App 的網路活動與傳給 openExternal 的參數，
  //       Then App 本身沒有任何對外請求，唯一的對外行為是這個只帶餐點名稱的 Google Maps 網址
  const launched = await launchLunchAtBeef();
  let cleanupError: unknown;
  try {
    const { app, page } = launched;
    await fakeOpenExternal(app, 'success');

    // 實際送出的請求（Issue #10 W-3、W-4：測試掛在 defaultSession 上，main 不得再註冊 onSendHeaders 蓋掉它）
    await app.evaluate(({ session }) => {
      const g = globalThis as unknown as { __qaSent: string[] };
      g.__qaSent = [];
      session.defaultSession.webRequest.onSendHeaders({ urls: ['http://*/*', 'https://*/*'] }, (details) => {
        g.__qaSent.push(details.url);
      });
    });
    const requested: string[] = [];
    page.on('request', (request) => requested.push(request.url()));

    // 操作：再轉幾次、點結果
    await spinOnce(page);
    await clickResult(page, (await readResult(page))?.name ?? BEEF);
    await expect.poll(async () => (await openCalls(app)).length, { message: '應開啟一次地圖' }).toBe(1);
    await spinOnce(page);

    // 負向斷言：讓「若有被放行就會發生」的非同步事件有時間發生
    await page.waitForTimeout(1500);

    const sent = await app.evaluate(() => (globalThis as unknown as { __qaSent: string[] }).__qaSent);
    expect(sent, 'main 的 webRequest 觀察到的 http／https 請求').toEqual([]);
    expect(requested.filter((url) => /^https?:/i.test(url)), 'renderer 發出的 http／https 請求').toEqual([]);

    // 唯一的對外行為：一個只帶餐點名稱的網址
    const calls = await openCalls(app);
    expect(calls).toHaveLength(1);
    const opened = new URL(calls[0]);
    expect(opened.protocol).toBe('https:');
    expect(opened.host).toBe('www.google.com');
    expect(opened.pathname).toBe('/maps/search/');
    expect([...opened.searchParams.keys()], '只有 api 與 query 兩個參數').toEqual(['api', 'query']);
    expect(opened.searchParams.get('api')).toBe('1');
    const queryName = opened.searchParams.get('query');
    expect(LUNCH, 'query 就是餐點名稱，沒有時段、時間或其他內容').toContain(queryName);
    expect(calls[0]).toBe(MAPS_PREFIX + encodeURIComponent(queryName ?? ''));
  } finally {
    cleanupError = await closeApp(launched);
  }
  if (cleanupError) throw cleanupError;
});

test('叫不起瀏覽器時顯示錯誤並可複製名稱', async () => {
  // AC-7：Given shell.openExternal 回報失敗，When 我點擊結果「牛肉麵」，Then 顯示「無法開啟瀏覽器搜尋 Google Maps」與「複製餐點名稱」；
  //       When 我按「複製餐點名稱」，Then 剪貼簿內容是「牛肉麵」，按鈕顯示「已複製」約 2 秒後恢復「複製餐點名稱」；App 不卡住、仍可繼續使用
  const launched = await launchLunchAtBeef();
  let cleanupError: unknown;
  try {
    const { app, page } = launched;
    await fakeOpenExternal(app, 'fail');
    await writeClipboard(app, CLIPBOARD_SENTINEL);

    await clickResult(page, BEEF);

    // 錯誤提示：role=alert、標題與內文為固定文字、「複製餐點名稱」取得焦點、另有「關閉」
    const alert = failAlert(page);
    await expect(alert).toBeVisible();
    await expect(alert).toHaveCount(1);
    expect(squash(await alert.innerText()), '內文為固定文字').toContain(squash(FAIL_BODY));
    const copy = alert.getByRole('button', { name: COPY, exact: true });
    await expect(copy).toBeVisible();
    await expect(copy, '「複製餐點名稱」取得焦點').toBeFocused();
    await expect(alert.getByRole('button', { name: CLOSE, exact: true })).toBeVisible();
    expect(await openCalls(app), '有嘗試用 shell.openExternal 開啟').toEqual([BEEF_URL]);
    expect(await readClipboard(app), '只有按下「複製餐點名稱」才會寫入剪貼簿').toBe(CLIPBOARD_SENTINEL);

    // 複製：剪貼簿是餐點名稱純文字；按鈕變「已複製」固定顯示 2 秒後恢復
    const copyOrCopied = alert.getByRole('button', { name: /^(複製餐點名稱|已複製)$/ });
    const startedAt = Date.now();
    await copy.click();
    await expect(copyOrCopied).toContainText(COPIED);
    await expect.poll(() => readClipboard(app), { message: '剪貼簿應為餐點名稱' }).toBe(BEEF);
    // 「固定顯示 2 秒」：約 1 秒後仍是「已複製」
    await page.waitForTimeout(Math.max(0, 1000 - (Date.now() - startedAt)));
    await expect(copyOrCopied, '約 1 秒後仍顯示「已複製」').toContainText(COPIED);
    await expect(copyOrCopied, '約 2 秒後恢復').toContainText(COPY, { timeout: 3000 });
    const elapsed = Date.now() - startedAt;
    expect(elapsed, `「已複製」顯示約 2 秒（實測 ${elapsed}ms）`).toBeGreaterThanOrEqual(1800);
    expect(elapsed, `「已複製」顯示約 2 秒（實測 ${elapsed}ms）`).toBeLessThan(3500);
    expect(await readClipboard(app), '恢復後剪貼簿內容不變').toBe(BEEF);

    // App 不卡住、仍可繼續使用：能再轉一次，結果卡更新
    const next = await spinOnce(page);
    expect(LUNCH).toContain(next.name);
  } finally {
    cleanupError = await closeApp(launched);
  }
  if (cleanupError) throw cleanupError;
});

test('切回時段後保留的結果仍可開地圖', async () => {
  // AC-8：Given 午餐的結果是「牛肉麵」，When 我切到其他時段再切回午餐並點擊結果，Then 一樣開啟 Google Maps 搜尋「牛肉麵」
  const launched = await launchWithMeals({
    meals: [...only('午餐', LUNCH), ...only('晚餐', ['鍋貼', '水餃', '燒餅'])],
    tab: '午餐',
  });
  let cleanupError: unknown;
  try {
    const { app, page } = launched;
    await fakeOpenExternal(app, 'success');
    await spinForced(page, 0, LUNCH.length, BEEF);

    // 切到晚餐：那裡沒有結果、沒有可點擊的元素
    await selectTab(page, '晚餐');
    expect(await mapsTargetCount(page), '晚餐沒有結果').toBe(0);
    // 切回午餐：結果仍在
    await selectTab(page, '午餐');
    await expect.poll(() => readResult(page), { message: '切回午餐後結果仍在' }).toEqual({ label: '午餐', name: BEEF });

    await clickResult(page, BEEF);
    await expect.poll(() => openCalls(app)).toEqual([BEEF_URL]);
    expect(await alertTexts(page)).toEqual([]);
  } finally {
    cleanupError = await closeApp(launched);
  }
  if (cleanupError) throw cleanupError;
});

test('結果被清除後沒有可點擊的結果', async () => {
  // AC-9：Given 午餐的結果「牛肉麵」因編輯或刪除而被清除，When 我查看午餐，Then 沒有可點擊開啟地圖的結果
  const launched = await launchLunchAtBeef();
  let cleanupError: unknown;
  try {
    const { app, page } = launched;
    await fakeOpenExternal(app, 'success');
    expect(await mapsTargetCount(page), '前提：結果「牛肉麵」在結果卡上').toBe(1);

    // 編輯：把結果餐點改名 → 結果清除，回到佔位狀態
    await renameMeal(page, BEEF, '改名麵');
    await expect.poll(() => mapsTargetCount(page), { message: '編輯結果餐點後沒有可點擊的結果' }).toBe(0);
    await expect(page.getByText(/^(早餐|午餐|晚餐|宵夜)就吃$/)).toHaveCount(0);
    await expect(page.getByText(PLACEHOLDER, { exact: true })).toBeVisible();

    // 刪除：再轉出一個結果後刪掉它 → 結果清除
    const second = await spinOnce(page);
    expect(await mapsTargetCount(page), '前提：再轉後結果卡上有可點擊的結果').toBe(1);
    await deleteMeal(page, second.name);
    await dismissAnyPopup(page, 1500);
    await expect.poll(() => mapsTargetCount(page), { message: '刪除結果餐點後沒有可點擊的結果' }).toBe(0);
    await expect(page.getByText(/^(早餐|午餐|晚餐|宵夜)就吃$/)).toHaveCount(0);

    expect(await openCalls(app), '整個過程沒有開啟地圖').toEqual([]);
  } finally {
    cleanupError = await closeApp(launched);
  }
  if (cleanupError) throw cleanupError;
});

test('main 拒絕偽造的開地圖請求', async () => {
  // AC-10：Given renderer 呼叫開地圖 API 時傳入不存在的 id、未知時段或一段完整 URL，When main 處理請求，Then 拒絕且不呼叫 shell.openExternal
  const launched = await launchWithMeals({ meals: only('午餐', LUNCH), tab: '午餐' });
  let cleanupError: unknown;
  try {
    const { app, page, userDataDir } = launched;
    await fakeOpenExternal(app, 'success');

    const beefId = findMealId(readMealsJson(userDataDir), BEEF);
    expect(beefId, '資料檔中應找得到「牛肉麵」的 id（JSON 內含該名稱且有 id 欄位的物件）').not.toBeUndefined();
    const missingId: unknown = typeof beefId === 'number' ? 999_999 : 'no-such-meal-id';
    const evilUrl = 'https://evil.example/phish?q=1';
    const mapsUrl = 'https://www.google.com/maps/search/?api=1&query=hacked';

    const forged: { title: string; args: unknown[] }[] = [
      { title: 'id 不存在', args: [missingId, 'lunch'] },
      { title: 'id 為完整網址（Google Maps）', args: [mapsUrl, 'lunch'] },
      { title: 'id 為完整網址（外部網站）', args: [evilUrl, 'lunch'] },
      { title: 'id 為空字串', args: ['', 'lunch'] },
      { title: 'id 為既有 id 加字尾', args: [`${String(beefId)}-x`, 'lunch'] },
      { title: 'id 為 null', args: [null, 'lunch'] },
      { title: 'id 為物件', args: [{ id: beefId }, 'lunch'] },
      { title: 'id 為陣列', args: [[beefId], 'lunch'] },
      { title: '未知時段', args: [beefId, 'brunch'] },
      { title: '時段為空字串', args: [beefId, ''] },
      { title: '時段為中文標籤而非 id', args: [beefId, '午餐'] },
      { title: '時段大小寫不符', args: [beefId, 'LUNCH'] },
      { title: '時段為 null', args: [beefId, null] },
      { title: '時段為 undefined', args: [beefId, undefined] },
      { title: '時段為完整網址', args: [beefId, evilUrl] },
      { title: '只送一個完整網址', args: [evilUrl] },
      { title: '只送一個完整網址（Google Maps）', args: [mapsUrl] },
      { title: '物件參數：未知時段', args: [{ id: beefId, period: 'brunch' }] },
      { title: '物件參數：只有網址', args: [{ url: evilUrl }] },
      { title: '沒有任何參數', args: [] },
    ];
    for (const item of forged) {
      const call = await callHunger(page, 'openMaps', item.args);
      expect(call.available, `${item.title}：window.hunger.openMaps 應存在（Issue §規則：preload 暴露以餐點 id 與時段開啟地圖的 API）`).toBe(true);
    }

    // 負向斷言：讓「若有被放行就會發生」的非同步事件有時間發生
    await page.waitForTimeout(600);
    expect(await openCalls(app), '偽造的請求一律不得呼叫 shell.openExternal').toEqual([]);
    expect(await alertTexts(page), '偽造請求不影響畫面（結果卡沒有更新，不顯示錯誤）').toEqual([]);

    // 對照組：同一個 API 送出合法請求（真實的餐點 id 與時段）會開啟地圖
    const ok = await callHunger(page, 'openMaps', [beefId, 'lunch']);
    expect(ok.outcome, '合法請求應成功回傳').toBe('returned');
    await expect
      .poll(() => openCalls(app), { message: '合法請求應以 shell.openExternal 開啟地圖（證明 API 簽章沒有猜錯）' })
      .toEqual([BEEF_URL]);
  } finally {
    cleanupError = await closeApp(launched);
  }
  if (cleanupError) throw cleanupError;
});

test('停下後焦點在 Maps 點擊區', async () => {
  // AC-11：Given 轉盤剛停下，When 我查看焦點，Then 焦點在 Maps 點擊區，按 Tab 移到「再轉一次」
  const launched = await launchWithMeals({ meals: only('午餐', LUNCH), tab: '午餐' });
  let cleanupError: unknown;
  try {
    const { page } = launched;

    // 一般動畫（約 3 秒）：以滑鼠點「轉盤！」，停下後焦點應移到結果卡的 Maps 點擊區
    await page.getByRole('button', { name: SPIN, exact: true }).click();
    await expect.poll(() => mapsTargetCount(page), { timeout: 8000, message: '轉盤應在數秒內停下並出現結果' }).toBe(1);
    const result = await readResult(page);
    expect(result).not.toBeNull();
    await expect(mapsButton(page, result?.name ?? ''), '停下後焦點在 Maps 點擊區').toBeFocused();

    // 按 Tab：移到「再轉一次」（鍵盤順序：Maps 點擊區 → 再轉一次）
    await page.keyboard.press('Tab');
    const active = await page.evaluate(() => {
      const element = document.activeElement;
      return {
        tag: element?.tagName ?? '',
        text: (element?.textContent ?? '').trim(),
        label: element?.getAttribute('aria-label') ?? '',
      };
    });
    expect(active.tag).toBe('BUTTON');
    expect(`${active.text} ${active.label}`, 'Tab 之後焦點在「再轉一次」').toContain(RESPIN);
    await expect(page.getByRole('button', { name: RESPIN, exact: true })).toBeFocused();

    // 再轉一次（減少動畫，立即停下）：焦點又回到 Maps 點擊區
    const next = await spinOnce(page);
    await expect(mapsButton(page, next.name), '再轉一次停下後焦點回到 Maps 點擊區').toBeFocused();
  } finally {
    cleanupError = await closeApp(launched);
  }
  if (cleanupError) throw cleanupError;
});

test('結果保留但不足三個時仍可開地圖', async () => {
  // AC-12：Given 午餐剛好 3 個、結果是「牛肉麵」，我刪除另一個午餐餐點後午餐剩 2 個（結果卡保留、「再轉一次」停用），
  //        When 我點擊結果卡，Then 照常以 shell.openExternal 開啟搜尋「牛肉麵」的 Google Maps 網址
  const launched = await launchLunchAtBeef();
  let cleanupError: unknown;
  try {
    const { app, page } = launched;
    await fakeOpenExternal(app, 'success');

    await deleteMeal(page, '滷肉飯');
    // #20 的結果保留彈窗（「午餐只剩 2 個餐點」）會在這時跳出，寬鬆處理
    await dismissAnyPopup(page, 1500);

    // 前提：結果卡保留、「再轉一次」停用
    await expect.poll(() => readResult(page), { message: '結果卡保留' }).toEqual({ label: '午餐', name: BEEF });
    await expect(page.getByRole('button', { name: RESPIN, exact: true })).toBeDisabled();

    await clickResult(page, BEEF);
    await expect.poll(() => openCalls(app), { message: '不足 3 個時仍可開地圖' }).toEqual([BEEF_URL]);
    await page.waitForTimeout(500);
    expect(await alertTexts(page), '沒有錯誤提示').toEqual([]);
    expect(await readResult(page), '結果卡仍在').toEqual({ label: '午餐', name: BEEF });
  } finally {
    cleanupError = await closeApp(launched);
  }
  if (cleanupError) throw cleanupError;
});

test('id 不存在時不開地圖且只顯示固定文字', async () => {
  // AC-13：Given 開地圖請求帶的 id 在 main 查不到餐點，When main 處理請求，
  //        Then 不呼叫 shell.openExternal、不寫入紀錄，畫面只顯示固定文字「找不到這個餐點，請再轉一次」
  const launched = await launchWithMeals({ meals: only('午餐', LUNCH), tab: '午餐' });
  let cleanupError: unknown;
  try {
    const { app, page, userDataDir } = launched;
    await fakeOpenExternal(app, 'success');

    const result = await spinOnce(page);
    const staleId = findMealId(readMealsJson(userDataDir), result.name);
    expect(staleId, `資料檔中應找得到「${result.name}」的 id`).not.toBeUndefined();
    const missingId: unknown = typeof staleId === 'number' ? 999_999 : 'no-such-meal-id';

    // (a) renderer 直接呼叫 preload API 送出從未存在的 id：不開地圖、不寫紀錄
    const direct = await callHunger(page, 'openMaps', [missingId, 'lunch']);
    expect(direct.available, 'window.hunger.openMaps 應存在').toBe(true);
    await page.waitForTimeout(500);
    expect(await openCalls(app), '不存在的 id：不得呼叫 shell.openExternal').toEqual([]);
    expectNoMapRecord(userDataDir, result.name, '不存在的 id');

    // (b) 結果卡尚未更新前餐點已被刪除（過期的結果卡）：先以 preload 直接刪除該餐點，再對「舊的結果按鈕」送出點擊
    const stale = await page.evaluate(async (id) => {
      const hunger = (window as unknown as { hunger?: Record<string, unknown> }).hunger;
      const button = document.querySelector('button[aria-label^="在 Google Maps 搜尋"]');
      const deleteApi = hunger?.deleteMeal;
      if (button === null || typeof deleteApi !== 'function') return { ready: false, connected: false };
      await (deleteApi as (...a: unknown[]) => unknown).call(hunger, id);
      (button as HTMLButtonElement).click();
      return { ready: true, connected: button.isConnected };
    }, staleId);
    expect(stale.ready, '前提：結果卡上有結果按鈕、preload 有 deleteMeal（沿用 #17 的假設）').toBe(true);

    await page.waitForTimeout(800);
    expect(await openCalls(app), '查不到餐點：不得呼叫 shell.openExternal').toEqual([]);
    expectNoMapRecord(userDataDir, result.name, '查不到餐點');
    // 畫面上沒有「無法開啟瀏覽器」的失敗提示（那是 openExternal 失敗才有的）
    await expect(page.getByText(FAIL_TITLE)).toHaveCount(0);
    if (stale.connected) {
      // 舊的結果按鈕仍在畫面上：點擊後 main 查不到 id，畫面只顯示固定文字，且不提供「複製餐點名稱」
      await expect(page.getByText(NOT_FOUND_TEXT, { exact: true })).toBeVisible();
      await expect(page.getByRole('button', { name: COPY, exact: true })).toHaveCount(0);
      const texts = await alertTexts(page);
      for (const text of texts) {
        expect(squash(text), '錯誤提示只有固定文字').toBe(squash(NOT_FOUND_TEXT) + (text.includes(CLOSE) ? CLOSE : ''));
      }
    } else {
      // 畫面在刪除回應之前就已同步更新、舊按鈕已脫離畫面：過期的結果卡無法製造（缺口），改為斷言結果卡已清除且沒有任何錯誤提示
      expect(await mapsTargetCount(page), '結果卡已清除').toBe(0);
      expect(await alertTexts(page), '沒有任何錯誤提示').toEqual([]);
    }
    // 提示出現後結果卡被清掉：沒有可點擊的結果，也沒有「〇〇就吃」
    await expect.poll(() => mapsTargetCount(page), { message: 'id 不存在後結果卡應被清掉（沒有可點擊的結果）' }).toBe(0);
    await expect(page.getByText(/^(早餐|午餐|晚餐|宵夜)就吃$/)).toHaveCount(0);

    // (c) 該餐點已被刪除後，再以原本的 id 呼叫：不開地圖、不寫紀錄
    const again = await callHunger(page, 'openMaps', [staleId, 'lunch']);
    expect(again.available).toBe(true);
    await page.waitForTimeout(500);
    expect(await openCalls(app), '已刪除餐點的 id：不得呼叫 shell.openExternal').toEqual([]);
    expectNoMapRecord(userDataDir, result.name, '已刪除餐點的 id');
  } finally {
    cleanupError = await closeApp(launched);
  }
  if (cleanupError) throw cleanupError;

  // ===== 補強（契約批次 qa-sync：U-06、S-1）：結果卡被清掉、結果區回到對應外觀、過程沒有任何寫入 =====
  // 過期結果卡的製造方式依契約 §5.3：以 preload 直接刪掉作為結果的餐點（main 不推送變更，畫面上的結果卡不會更新），之後再點那張結果卡。

  // (d) 餐點足夠（午餐 4 個，刪掉結果那個後仍有 3 個）：結果卡被清掉，結果區回到「未轉」佔位外觀
  {
    const launchedEnough = await launchWithMeals({ meals: only('午餐', [...LUNCH, '燒肉飯']), tab: '午餐' });
    let cleanupErrorEnough: unknown;
    try {
      const { app, page, userDataDir } = launchedEnough;
      await fakeOpenExternal(app, 'success');
      await writeClipboard(app, CLIPBOARD_SENTINEL);
      const result = await spinOnce(page);
      const staleId = findMealId(readMealsJson(userDataDir), result.name);
      expect(staleId, `資料檔中應找得到「${result.name}」的 id`).not.toBeUndefined();

      const removed = await callHunger(page, 'deleteMeal', [staleId]);
      expect(removed.available, 'window.hunger.deleteMeal 應存在（沿用 #17 的假設）').toBe(true);
      await page.waitForTimeout(500);
      expect(await readResult(page), '前提：main 不推送變更，過期的結果卡仍在畫面上').toEqual({ label: '午餐', name: result.name });
      const baseline = writeBaseline(userDataDir);

      await mapsButton(page, result.name).click();

      // 固定文字提示：只有「找不到這個餐點，請再轉一次」，不含 id、餐點名稱，沒有「複製餐點名稱」
      const notFound = page.getByRole('alert').filter({ hasText: NOT_FOUND_TEXT });
      await expect(notFound, '應顯示固定文字提示').toBeVisible();
      const noticeText = (await notFound.innerText()).trim();
      expect(squash(noticeText), '提示只有固定文字（可帶「關閉」按鈕文字）').toBe(squash(NOT_FOUND_TEXT) + (noticeText.includes(CLOSE) ? CLOSE : ''));
      expect(noticeText, '文案不含餐點名稱').not.toContain(result.name);
      expect(noticeText, '文案不含 id').not.toContain(String(staleId));
      await expect(page.getByRole('button', { name: COPY, exact: true }), '沒有「複製餐點名稱」').toHaveCount(0);
      await expect(notFound.getByRole('button', { name: CLOSE, exact: true }), '只有「關閉」').toBeVisible();

      // 結果卡被清掉，結果區回到餐點數足夠的「未轉」佔位外觀
      await expect.poll(() => mapsTargetCount(page), { message: '結果卡應被清掉（沒有可點擊的結果）' }).toBe(0);
      expect(await readResult(page)).toBeNull();
      await expect(page.getByText(/^(早餐|午餐|晚餐|宵夜)就吃$/)).toHaveCount(0);
      await expect(page.getByText(PLACEHOLDER, { exact: true }), '結果區回到未轉佔位外觀').toBeVisible();
      await expect(page.getByRole('button', { name: SPIN, exact: true }), '轉盤按鈕回到「轉盤！」且可按').toBeEnabled();
      await expect(page.getByRole('button', { name: RESPIN, exact: true }), '沒有「再轉一次」').toHaveCount(0);
      await expect(page.getByText('至少需要 3 個餐點才能轉盤', { exact: true }), '餐點足夠時不顯示不足提示').toHaveCount(0);

      // 過程中沒有任何寫入（觀察至少 1 秒，契約 §8.4）：不開地圖、剪貼簿不變、資料目錄沒有新增或改動任何項目、餐點庫位元組不變
      await page.waitForTimeout(1000);
      expect(await openCalls(app), '查不到餐點：不得呼叫 shell.openExternal').toEqual([]);
      expect(await readClipboard(app), '不得寫剪貼簿').toBe(CLIPBOARD_SENTINEL);
      const after = writeBaseline(userDataDir);
      expect(after.entries, '清掉結果卡不得寫入任何檔案（餐點庫、設定檔、地圖開啟紀錄、暫存檔）').toEqual(baseline.entries);
      expect(after.meals, '餐點庫位元組不變').toBe(baseline.meals);
      expectNoMapRecord(userDataDir, result.name, '清掉結果卡');
    } finally {
      cleanupErrorEnough = await closeApp(launchedEnough);
    }
    if (cleanupErrorEnough) throw cleanupErrorEnough;
  }

  // (e) 餐點不足（午餐剩 2 個、結果卡保留，再刪掉結果那個）：結果卡被清掉，結果區回到「不足 3 個」外觀，過程沒有任何寫入
  {
    const launchedShort = await launchLunchAtBeef();
    let cleanupErrorShort: unknown;
    try {
      const { app, page, userDataDir } = launchedShort;
      await fakeOpenExternal(app, 'success');
      await writeClipboard(app, CLIPBOARD_SENTINEL);

      // 刪除另一個午餐餐點 → 午餐剩 2 個、結果卡保留（#20，同 AC-12 的前置）
      await deleteMeal(page, '滷肉飯');
      await dismissAnyPopup(page, 1500);
      await expect.poll(() => readResult(page), { message: '前提：結果卡保留' }).toEqual({ label: '午餐', name: BEEF });

      const staleId = findMealId(readMealsJson(userDataDir), BEEF);
      expect(staleId, `資料檔中應找得到「${BEEF}」的 id`).not.toBeUndefined();
      const removed = await callHunger(page, 'deleteMeal', [staleId]);
      expect(removed.available, 'window.hunger.deleteMeal 應存在（沿用 #17 的假設）').toBe(true);
      await page.waitForTimeout(500);
      expect(await readResult(page), '前提：main 不推送變更，過期的結果卡仍在畫面上').toEqual({ label: '午餐', name: BEEF });
      const baseline = writeBaseline(userDataDir);

      await mapsButton(page, BEEF).click();

      const notFound = page.getByRole('alert').filter({ hasText: NOT_FOUND_TEXT });
      await expect(notFound, '應顯示固定文字提示').toBeVisible();
      await expect(page.getByRole('button', { name: COPY, exact: true }), '沒有「複製餐點名稱」').toHaveCount(0);

      // 結果卡被清掉，結果區回到「不足 3 個」外觀：不足提示、轉盤按鈕停用、沒有結果卡與「再轉一次」
      await expect.poll(() => mapsTargetCount(page), { message: '結果卡應被清掉（沒有可點擊的結果）' }).toBe(0);
      expect(await readResult(page)).toBeNull();
      await expect(page.getByText(/^(早餐|午餐|晚餐|宵夜)就吃$/)).toHaveCount(0);
      await expect(page.getByText('至少需要 3 個餐點才能轉盤', { exact: true }), '結果區回到不足 3 個外觀').toBeVisible();
      await expect(page.getByRole('button', { name: SPIN, exact: true }), '轉盤按鈕停用').toBeDisabled();
      await expect(page.getByRole('button', { name: RESPIN, exact: true }), '沒有「再轉一次」').toHaveCount(0);

      await page.waitForTimeout(1000);
      expect(await openCalls(app), '查不到餐點：不得呼叫 shell.openExternal').toEqual([]);
      expect(await readClipboard(app), '不得寫剪貼簿').toBe(CLIPBOARD_SENTINEL);
      const after = writeBaseline(userDataDir);
      expect(after.entries, '清掉結果卡不得寫入任何檔案（餐點庫、設定檔、地圖開啟紀錄、暫存檔）').toEqual(baseline.entries);
      expect(after.meals, '餐點庫位元組不變').toBe(baseline.meals);
      expectNoMapRecord(userDataDir, BEEF, '清掉結果卡');
    } finally {
      cleanupErrorShort = await closeApp(launchedShort);
    }
    if (cleanupErrorShort) throw cleanupErrorShort;
  }

  // (f) 邊界：午餐剛好 3 個、以 preload 刪掉結果本身（main 剩 2 個，但 renderer 沒收到通知，畫面仍是 3 個）。
  //     (d) 刻意用 4→3 避開、(e) 的前後都不足，只有這一格會讓「畫面清單的餐點數」與「main 的真值」落在 3 的兩側。
  //     AC-13 寫「結果區回到該時段目前餐點數對應的外觀」，沒有指明「目前」是 renderer 手上的清單還是 main 的真值，所以這裡不挑邊：
  //       解讀 A（畫面清單，3 個）：回到未轉佔位，「轉盤！」可按、沒有不足提示；
  //       解讀 B（main 真值，2 個）：回到不足 3 個外觀，「轉盤！」停用、有不足提示。
  //     斷言兩種解讀其中之一「整組一致」，不接受混搭（例如結果卡已清掉卻仍有「再轉一次」，或未轉佔位與不足提示同時出現）；
  //     不斷言餐點數的數字（K）。實際採用哪一種記在 test annotation，待 Spec 指明後再收斂成單一斷言。
  {
    const launchedEdge = await launchWithMeals({ meals: only('午餐', LUNCH), tab: '午餐' });
    let cleanupErrorEdge: unknown;
    try {
      const { app, page, userDataDir } = launchedEdge;
      await fakeOpenExternal(app, 'success');
      await writeClipboard(app, CLIPBOARD_SENTINEL);
      const result = await spinForced(page, 0, LUNCH.length, BEEF);

      const staleId = findMealId(readMealsJson(userDataDir), result.name);
      expect(staleId, `資料檔中應找得到「${result.name}」的 id`).not.toBeUndefined();
      const removed = await callHunger(page, 'deleteMeal', [staleId]);
      expect(removed.available, 'window.hunger.deleteMeal 應存在（沿用 #17 的假設）').toBe(true);
      await page.waitForTimeout(500);
      expect(await readResult(page), '前提：main 不推送變更，過期的結果卡仍在畫面上').toEqual({ label: '午餐', name: BEEF });
      const baseline = writeBaseline(userDataDir);

      await mapsButton(page, BEEF).click();

      const notFound = page.getByRole('alert').filter({ hasText: NOT_FOUND_TEXT });
      await expect(notFound, '應顯示固定文字提示').toBeVisible();
      const noticeText = (await notFound.innerText()).trim();
      expect(squash(noticeText), '提示只有固定文字（可帶「關閉」按鈕文字）').toBe(squash(NOT_FOUND_TEXT) + (noticeText.includes(CLOSE) ? CLOSE : ''));
      expect(noticeText, '文案不含餐點名稱').not.toContain(BEEF);
      expect(noticeText, '文案不含 id').not.toContain(String(staleId));
      await expect(page.getByRole('button', { name: COPY, exact: true }), '沒有「複製餐點名稱」').toHaveCount(0);

      // 結果卡被清掉；結果區的外觀是「未轉」或「不足 3 個」其中一整組，不能混搭
      const appearance = async (): Promise<string> => {
        const cards = await mapsTargetCount(page);
        const done = await page.getByText(/^(早餐|午餐|晚餐|宵夜)就吃$/).count();
        const respin = await page.getByRole('button', { name: RESPIN, exact: true }).count();
        const placeholder = await page.getByText(PLACEHOLDER, { exact: true }).count();
        const short = await page.getByText('至少需要 3 個餐點才能轉盤', { exact: true }).count();
        const spin = page.getByRole('button', { name: SPIN, exact: true });
        const spinCount = await spin.count();
        const spinDisabled = spinCount === 1 ? await spin.isDisabled() : null;
        const detail = `卡片 ${String(cards)}、「就吃」${String(done)}、「再轉一次」${String(respin)}、佔位 ${String(placeholder)}、不足提示 ${String(short)}、「轉盤！」${String(spinCount)} 個（停用：${String(spinDisabled)}）`;
        if (cards === 0 && done === 0 && respin === 0 && spinCount === 1) {
          if (placeholder === 1 && short === 0 && spinDisabled === false) return 'A-未轉佔位';
          if (short >= 1 && spinDisabled === true) return 'B-不足3個';
        }
        return `混搭或未清乾淨：${detail}`;
      };
      await expect
        .poll(appearance, { timeout: 5000, message: '結果區應整組回到「未轉」或「不足 3 個」其中一種外觀' })
        .toMatch(/^(A-未轉佔位|B-不足3個)$/);
      test.info().annotations.push({ type: 'AC-13 (f) 3→2 邊界採用的解讀', description: await appearance() });

      // 過程中沒有任何寫入（觀察至少 1 秒，契約 §8.4）
      await page.waitForTimeout(1000);
      expect(await openCalls(app), '查不到餐點：不得呼叫 shell.openExternal').toEqual([]);
      expect(await readClipboard(app), '不得寫剪貼簿').toBe(CLIPBOARD_SENTINEL);
      const after = writeBaseline(userDataDir);
      expect(after.entries, '清掉結果卡不得寫入任何檔案（餐點庫、設定檔、地圖開啟紀錄、暫存檔）').toEqual(baseline.entries);
      expect(after.meals, '餐點庫位元組不變').toBe(baseline.meals);
      expectNoMapRecord(userDataDir, BEEF, '清掉結果卡');
    } finally {
      cleanupErrorEdge = await closeApp(launchedEdge);
    }
    if (cleanupErrorEdge) throw cleanupErrorEdge;
  }
});

// ---------- 額外測試（見檔頭） ----------

// 額外（Issue 驗收測試欄沒有列）
test('名稱含空格與符號時點擊結果的網址正確', async () => {
  // 額外：表「空格與符號」——「A&W 漢堡#1」（剛好 8 個字）經畫面轉盤、點擊，傳給 openExternal 的網址 query 為 A%26W%20%E6%BC%A2%E5%A0%A1%231
  const name = 'A&W 漢堡#1';
  const launched = await launchWithMeals({ meals: only('午餐', [name, '滷肉飯', '排骨飯']), tab: '午餐' });
  let cleanupError: unknown;
  try {
    const { app, page } = launched;
    await fakeOpenExternal(app, 'success');
    await spinForced(page, 0, 3, name);

    await clickResult(page, name);
    const expected = 'https://www.google.com/maps/search/?api=1&query=A%26W%20%E6%BC%A2%E5%A0%A1%231';
    await expect.poll(() => openCalls(app)).toEqual([expected]);
    const opened = new URL((await openCalls(app))[0]);
    expect([...opened.searchParams.keys()], '不被截斷或拆成其他參數').toEqual(['api', 'query']);
    expect(opened.searchParams.get('query')).toBe(name);
    expect(expected).not.toContain('+');
  } finally {
    cleanupError = await closeApp(launched);
  }
  if (cleanupError) throw cleanupError;
});

// 額外（Issue 驗收測試欄沒有列）
test('關閉錯誤提示後結果卡仍可再點', async () => {
  // 額外：表「關閉錯誤提示」——按「關閉」提示消失，結果卡仍在可再點
  const launched = await launchLunchAtBeef();
  let cleanupError: unknown;
  try {
    const { app, page } = launched;
    await fakeOpenExternal(app, 'fail');

    await clickResult(page, BEEF);
    const alert = failAlert(page);
    await expect(alert).toBeVisible();
    await alert.getByRole('button', { name: CLOSE, exact: true }).click();
    await expect(alert, '按「關閉」後提示消失').toHaveCount(0);
    await expect(page.getByText(FAIL_TITLE)).toHaveCount(0);
    expect(await readResult(page), '結果卡仍在').toEqual({ label: '午餐', name: BEEF });

    // 結果卡仍可再點：這次讓開啟成功，不再顯示錯誤
    await setOpenMode(app, 'success');
    await clickResult(page, BEEF);
    await expect.poll(() => openCalls(app), { message: '第二次點擊再次呼叫 openExternal' }).toEqual([BEEF_URL, BEEF_URL]);
    await page.waitForTimeout(500);
    expect(await alertTexts(page), '開啟成功時不顯示錯誤').toEqual([]);
  } finally {
    cleanupError = await closeApp(launched);
  }
  if (cleanupError) throw cleanupError;
});

// 額外（Issue 驗收測試欄沒有列）
test('開啟失敗只顯示固定文字且不寫入地圖紀錄', async () => {
  // 額外：規則「錯誤提示只用上述固定文字，不顯示 error.message」（SEC-C #4）與 G8「開啟失敗時不寫入地圖開啟紀錄」
  const launched = await launchLunchAtBeef();
  let cleanupError: unknown;
  try {
    const { app, page, userDataDir } = launched;
    await fakeOpenExternal(app, 'fail');

    await clickResult(page, BEEF);
    const alert = failAlert(page);
    await expect(alert).toBeVisible();
    await page.waitForTimeout(500);

    // 錯誤提示的文字只有固定的標題、內文與兩個按鈕（「複製餐點名稱」與「關閉」）
    const text = squash(await alert.innerText());
    expect(text).toBe(squash(`${FAIL_TITLE}${FAIL_BODY}${COPY}${CLOSE}`));
    // 整個畫面（含屬性）都沒有出現模擬的錯誤訊息
    const leaks = await page.evaluate((message) => {
      const found: string[] = [];
      for (const element of Array.from(document.querySelectorAll('*'))) {
        for (const attribute of Array.from(element.attributes)) {
          if (attribute.value.includes(message)) found.push(`${element.tagName}[${attribute.name}]`);
        }
        for (const node of Array.from(element.childNodes)) {
          if (node.nodeType === Node.TEXT_NODE && (node.textContent ?? '').includes(message)) found.push(`${element.tagName} 文字`);
        }
      }
      return found;
    }, FAIL_MESSAGE);
    expect(leaks, '畫面任何地方（文字與屬性）都不得出現 error.message').toEqual([]);
    expect(await page.evaluate(() => document.body.innerText)).not.toContain(FAIL_MESSAGE);

    // 沒有寫入地圖開啟紀錄（紀錄寫入屬 #23；紀錄檔若存在，內容不得含該餐點名稱）
    expectNoMapRecord(userDataDir, BEEF, '開啟失敗');
  } finally {
    cleanupError = await closeApp(launched);
  }
  if (cleanupError) throw cleanupError;
});

// 額外（Issue 驗收測試欄沒有列）
test('preload 不暴露通用的剪貼簿與外部開啟 API', async () => {
  // 額外：規則「不暴露通用的剪貼簿讀寫 API，也不提供讀取剪貼簿」（SEC-C #5）；資安約束「renderer 不得直接開外部網址」（SEC-A #1、#2）
  const launched = await launchWithMeals({ meals: only('午餐', LUNCH), tab: '午餐' });
  let cleanupError: unknown;
  try {
    const { app, page } = launched;
    await fakeOpenExternal(app, 'success');

    const surface = await page.evaluate(() => {
      const w = window as unknown as Record<string, unknown>;
      const hunger = w.hunger;
      return {
        keys: hunger !== null && typeof hunger === 'object' ? Object.keys(hunger) : null,
        hasIpcRenderer: 'ipcRenderer' in w,
        hasElectron: 'electron' in w,
        hasRequire: typeof w.require !== 'undefined',
      };
    });
    expect(surface.keys, 'preload 應暴露 window.hunger').not.toBeNull();
    expect(surface.keys).toContain('openMaps');
    const forbidden = /clipboard|external|readText|writeText|ipc|invoke|shell|openUrl|openLink|navigate/i;
    expect(
      (surface.keys ?? []).filter((key) => forbidden.test(key)),
      'window.hunger 不得有通用的剪貼簿、外部開啟或 IPC 方法',
    ).toEqual([]);
    expect(surface.hasIpcRenderer, '不得把 ipcRenderer 暴露給 renderer').toBe(false);
    expect(surface.hasElectron, '不得把 electron 模組暴露給 renderer').toBe(false);
    expect(surface.hasRequire, 'renderer 沒有 require').toBe(false);

    // renderer 讀不到剪貼簿：main 寫入哨兵後，renderer 端 navigator.clipboard.readText() 不得讀到它
    // （若 App 完全不用 navigator.clipboard，預設的 permission handler 也必須擋掉讀取；被拒絕或讀到其他內容都算通過）
    await writeClipboard(app, CLIPBOARD_SENTINEL);
    const readBack = await page.evaluate(async () => {
      try {
        return await navigator.clipboard.readText();
      } catch {
        return null;
      }
    });
    expect(readBack, 'renderer 不得讀到剪貼簿內容').not.toBe(CLIPBOARD_SENTINEL);

    // renderer 自己 window.open 外部網址也不會開啟（SEC-A #4 的視窗限制維持）
    await page.evaluate(() => {
      window.open('https://example.com');
    });
    await page.waitForTimeout(800);
    expect(app.windows()).toHaveLength(1);
    expect(await openCalls(app), 'renderer 自己開網址不得經過 shell.openExternal').toEqual([]);
  } finally {
    cleanupError = await closeApp(launched);
  }
  if (cleanupError) throw cleanupError;
});
