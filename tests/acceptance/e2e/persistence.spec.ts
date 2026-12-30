// QA 驗收測試：Issue #12 AC-10、AC-11、AC-12、AC-13（整合部分）、AC-14、AC-18
// 依據：Issue #12「規則或規格」（資料檔、原子寫入、讀取失敗狀態、preload 最小 API）、
//       「錯誤與邊界情境」「驗收條件」「驗收測試」。
//
// 假設（Issue 未明確定義，採最保守寫法；見 QA 回報的「契約缺口」）：
//  - 啟動方式：經 support/hunger-app.ts 的 launchApp(plan)（契約 §9）。全新目錄＝完成引導的設定檔＋空餐點庫種子
//    （`meals: []`，§9.3）；重開 App ＝ 關閉後以「同一個」userData 目錄再啟動一次（`reopenApp`：`userDataDir` ＋ `mainScreen: false`，不傳 meals、不重寫餐點庫）；
//    損毀檔、資料夾形式的資料檔在啟動前自己放進目錄，並以 `mainScreen: false` 啟動（不等四個分頁，錯誤畫面屬 #25）。
//    種子會多寫一個 hunger-settings.json（§2.3），它是 §2.7.1 的正式檔，不算暫存檔或殘留。
//  - 資料檔固定為 userData 根目錄下的 `hunger-meals.json`（Issue 明定）；其 JSON 結構未定義，
//    所以測試無法預先寫入合法資料，餐點一律經由畫面新增；對 JSON 只做「可解析」與「遞迴蒐集字串值」檢查。
//  - 暫存檔與殘留的判定依契約 §2.6.2、§2.7：暫存檔名為 `<正式檔名>.<pid>-<8 位小寫十六進位>.tmp`；
//    正式檔（§2.7.1）與舊檔（§2.7.2）是合法項目；其餘符合暫存檔格式或以 `hunger-` 開頭的項目都算殘留。
//    Chromium 自己的檔案（Cache、Local Storage…）不屬於 App 資料，不算殘留（§2.7.4）。
//  - AC-13 的「直接送出不合規請求」：以 renderer 呼叫 preload 暴露的 `window.hunger.addMeal(name, periods)`
//    （位置參數：名稱字串、時段 id 陣列；時段 id 為 breakfast／lunch／dinner／latenight，沿用 #10／#11 的時段表）。
//    方法名稱、參數形式與拒絕的表現方式（throw、reject 或回傳失敗物件）Issue 皆未定義，所以測試
//    只斷言「資料檔不變、重開後餐點庫不變」，不斷言拒絕的表現方式。
//  - 讀取失敗後畫面如何呈現屬 #25，本檔不斷言；畫面端的新增嘗試採寬鬆寫法（做得到才做，做不到不算失敗），
//    嚴格斷言放在「資料檔與資料夾沒被改動」。
//  - 對話框元素的定位假設同 add-meal.spec.ts（dialog「新增餐點」、textbox「餐點名稱」、checkbox 時段名、
//    button「取消」「＋ 新增」，✕ 的無障礙名稱假設為「關閉」）。
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { expect, test } from '@playwright/test';
import type { ElectronApplication, Locator, Page } from '@playwright/test';
import { LABELS, appFiles, applySize, dismissAnyPopup, launchApp, skipOnboardingIfShown } from './support/hunger-app';
import type { Label, Launched } from './support/hunger-app';

const MEALS_FILE = 'hunger-meals.json';
const SETTINGS_FILE = 'hunger-settings.json'; // 契約 §2.3：種子寫入的設定檔（§2.7.1 正式檔）

// 契約 §2.7：App 的檔案名稱。正式檔（§2.7.1）、舊檔（§2.7.2，錨定完整比對）、暫存檔（§2.6.2：`<正式檔名>.<pid>-<8 位小寫十六進位>.tmp`）
const OFFICIAL_FILES: readonly string[] = [MEALS_FILE, SETTINGS_FILE, 'hunger-map-log.json'];
const OLD_FILE_RE = /^hunger-(meals|map-log)\.corrupt-\d{8}-\d{6}(-\d+)?\.json$/;
const TEMP_FILE_RE = /^hunger-(meals|settings|map-log)\.json\.\d+-[0-9a-f]{8}\.tmp$/;

// 契約 §2.7.3、§2.7.4：符合暫存檔正規表示式的項目，以及任何以 hunger- 開頭、但不是正式檔或舊檔的項目。
// 只剩 strayTempEntriesDeep（遞迴子目錄，契約只談根目錄）使用；根目錄判定已改用 support helper 的 appFiles()，
// 此判定與 appFiles() 的 tempResidue ∪ unexpected 在根目錄上等價。遞迴語意是否納入契約，待 Spec 裁決。
function isAppStray(name: string): boolean {
  return TEMP_FILE_RE.test(name) || (name.startsWith('hunger-') && !OFFICIAL_FILES.includes(name) && !OLD_FILE_RE.test(name));
}

function makeUserDataDir(): string {
  return fs.mkdtempSync(path.join(os.tmpdir(), 'hunger-e2e-'));
}

// 只關閉 App，不刪目錄（需要重開的測試用）
async function closeOnly({ app }: Launched): Promise<void> {
  await app.close().catch(() => undefined);
}

// 重開 App：沿用既有 userData 目錄、不重寫餐點庫（契約 §9.2.1：meals 未給 ＝ 不寫 hunger-meals.json，
// 此時 launchApp 要求搭配 mainScreen: false，所以 launchApp 不會替我們等主畫面、關彈窗、切分頁）。
// 這裡自己補上等價步驟（對照 launchApp 的 §9.4）：等四個分頁、調成預設內容區 1280×800、略過引導（若有）、關掉開啟時的不足彈窗（若有）。
// 不傳 meals 是重點：傳了會重寫種子、蓋掉 App 剛存的資料，就測不到「重開後資料還在」。
async function reopenApp(userDataDir: string): Promise<Launched> {
  const launched = await launchApp({ userDataDir, mainScreen: false });
  try {
    await waitReady(launched.page);
    await applySize(launched.app, launched.page, { kind: 'content', width: 1280, height: 800 });
    const skipped = await skipOnboardingIfShown(launched.page, 1500);
    await dismissAnyPopup(launched.page, skipped ? 300 : 600);
  } catch (error) {
    await closeOnly(launched);
    throw error;
  }
  return launched;
}

// 關閉 App 並刪除暫存目錄；清理失敗時回傳而非拋出（理由同 skeleton.spec.ts）
async function removeDir(app: ElectronApplication | null, userDataDir: string): Promise<unknown> {
  if (app !== null) await app.close().catch(() => undefined);
  try {
    // 測試可能把資料檔做成資料夾或改過權限，force 刪除即可
    fs.rmSync(userDataDir, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
    return undefined;
  } catch (error) {
    console.warn(`清理暫存目錄失敗：${userDataDir}`, error);
    return error;
  }
}

function tabOf(page: Page, label: Label): Locator {
  return page.getByRole('tab').filter({ hasText: label });
}

async function waitReady(page: Page): Promise<void> {
  await expect(page.getByRole('tab')).toHaveCount(4);
}

async function selectTab(page: Page, label: Label): Promise<void> {
  await tabOf(page, label).click();
  await expect(page.getByText(`${label}的餐點`, { exact: true })).toBeVisible();
}

function triggerOf(page: Page): Locator {
  return page.getByRole('button', { name: '新增餐點', exact: true });
}

function dialogOf(page: Page): Locator {
  return page.getByRole('dialog', { name: '新增餐點' });
}

function nameInput(dialog: Locator): Locator {
  return dialog.getByRole('textbox', { name: '餐點名稱' });
}

function periodBox(dialog: Locator, label: Label): Locator {
  return dialog.getByRole('checkbox', { name: label, exact: true });
}

function addButton(dialog: Locator): Locator {
  return dialog.getByRole('button', { name: /^[＋+]?\s*新增$/ });
}

function cancelButton(dialog: Locator): Locator {
  return dialog.getByRole('button', { name: '取消', exact: true });
}

function closeButton(dialog: Locator): Locator {
  return dialog.getByRole('button', { name: '關閉', exact: true });
}

function rowsOf(page: Page): Locator {
  return page.getByRole('listitem');
}

async function openDialog(page: Page): Promise<Locator> {
  await triggerOf(page).click();
  const dialog = dialogOf(page);
  await expect(dialog).toBeVisible();
  return dialog;
}

async function setPeriods(dialog: Locator, periods: readonly Label[]): Promise<void> {
  for (const label of LABELS) {
    await periodBox(dialog, label).setChecked(periods.includes(label));
  }
}

async function addMealViaUi(page: Page, tab: Label, name: string, periods: readonly Label[]): Promise<void> {
  await selectTab(page, tab);
  const dialog = await openDialog(page);
  await nameInput(dialog).fill(name);
  await setPeriods(dialog, periods);
  await expect(addButton(dialog)).toBeEnabled();
  await addButton(dialog).click();
  await expect(dialog).toBeHidden();
}

async function badgeCount(page: Page, label: Label): Promise<number | null> {
  return tabOf(page, label).evaluate((el) => {
    const matches = (el.textContent ?? '').match(/\d+/g);
    return matches === null ? null : Number(matches[matches.length - 1]);
  });
}

// 畫面上整個餐點庫的快照：每個時段的計數、副標與清單列文字（含順序與時段標籤）
async function snapshotUi(page: Page): Promise<Record<Label, { badge: number | null; subtitle: string | null; rows: string[] }>> {
  const result = {} as Record<Label, { badge: number | null; subtitle: string | null; rows: string[] }>;
  for (const label of LABELS) {
    await selectTab(page, label);
    const rows = await rowsOf(page).evaluateAll((items) => items.map((item) => (item.textContent ?? '').trim()));
    const subtitleLocator = page.getByText(/^\d+ 個・依新增時間排序$/);
    const subtitle = (await subtitleLocator.count()) === 1 ? await subtitleLocator.first().innerText() : null;
    result[label] = { badge: await badgeCount(page, label), subtitle, rows };
  }
  return result;
}

function mealsPath(userDataDir: string): string {
  return path.join(userDataDir, MEALS_FILE);
}

function readBytes(userDataDir: string): Buffer | null {
  const file = mealsPath(userDataDir);
  return fs.existsSync(file) ? fs.readFileSync(file) : null;
}

function collectStrings(value: unknown, out: string[] = []): string[] {
  if (typeof value === 'string') out.push(value);
  else if (Array.isArray(value)) for (const item of value) collectStrings(item, out);
  else if (value !== null && typeof value === 'object') for (const item of Object.values(value)) collectStrings(item, out);
  return out;
}

// 資料目錄根目錄中 App 的殘留（契約 §2.7.3、§2.7.4）：暫存檔殘留 ∪ 非預期的 hunger- 檔案，判定共用 support helper 的 appFiles()。
function strayTempEntries(userDataDir: string): string[] {
  const f = appFiles(userDataDir);
  return [...f.tempResidue, ...f.unexpected].sort();
}

// 回傳 userData 目錄下所有項目（相對路徑，遞迴）中名稱符合 isAppStray 者，用來檢查寫入失敗後沒有殘留
function strayTempEntriesDeep(root: string): string[] {
  const found: string[] = [];
  const walk = (dir: string): void => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      const rel = path.relative(root, full);
      if (isAppStray(entry.name)) {
        found.push(rel);
      }
      if (entry.isDirectory() && rel !== MEALS_FILE && !/^(Cache|Code Cache|GPUCache|DawnCache|Local Storage|Session Storage|Shared Dictionary|blob_storage|Network|IndexedDB|Service Worker|WebStorage)/.test(rel)) {
        walk(full);
      }
    }
  };
  walk(root);
  return found;
}

// 直接呼叫 preload 暴露的新增 API。回傳 { available, outcome }：
//  - available：window.hunger.addMeal 是否為函式
//  - outcome：呼叫的結果（拒絕時 'threw'；成功或回傳任何值時 'returned'），測試不依賴拒絕的表現方式
interface ApiCall {
  available: boolean;
  outcome: 'threw' | 'returned' | 'unavailable';
}
async function callAddMeal(page: Page, name: unknown, periods: unknown): Promise<ApiCall> {
  return page.evaluate(
    async ({ n, p }) => {
      const api = (window as unknown as { hunger?: { addMeal?: (...args: unknown[]) => unknown } }).hunger;
      if (api === undefined || typeof api.addMeal !== 'function') return { available: false, outcome: 'unavailable' as const };
      try {
        await api.addMeal(n, p);
        return { available: true, outcome: 'returned' as const };
      } catch {
        return { available: true, outcome: 'threw' as const };
      }
    },
    { n: name, p: periods },
  );
}

test('重開 App 後餐點庫與時段與順序完全相同', async () => {
  const userDataDir = makeUserDataDir();
  let app: ElectronApplication | null = null;
  let cleanupError: unknown;
  try {
    // --- 第一次啟動：建立餐點庫（建立順序＝清單順序；混用單一時段、多時段、全部時段） ---
    const first = await launchApp({ userDataDir, meals: [] });
    app = first.app;
    await waitReady(first.page);
    await addMealViaUi(first.page, '早餐', '蛋餅', ['早餐']);
    await addMealViaUi(first.page, '午餐', '滷肉飯', ['午餐', '晚餐']);
    await addMealViaUi(first.page, '早餐', '飯糰', ['早餐']);
    await addMealViaUi(first.page, '宵夜', '鹹酥雞', ['宵夜']);
    await addMealViaUi(first.page, '晚餐', '水餃', ['早餐', '午餐', '晚餐', '宵夜']);
    await addMealViaUi(first.page, '早餐', '三明治', ['早餐', '宵夜']);

    const before = await snapshotUi(first.page);
    // 預期：早餐 蛋餅、飯糰、水餃、三明治；午餐 滷肉飯、水餃；晚餐 滷肉飯、水餃；宵夜 鹹酥雞、水餃、三明治
    expect(before.早餐.rows).toHaveLength(4);
    expect(before.午餐.rows).toHaveLength(2);
    expect(before.晚餐.rows).toHaveLength(2);
    expect(before.宵夜.rows).toHaveLength(3);
    expect(before.早餐.rows.map((row) => LABELS.reduce((text, l) => text.replaceAll(l, ''), row))).toEqual(['蛋餅', '飯糰', '水餃', '三明治']);
    expect([before.早餐.badge, before.午餐.badge, before.晚餐.badge, before.宵夜.badge]).toEqual([4, 2, 2, 3]);

    const fileBefore = readBytes(userDataDir);
    expect(fileBefore, '新增後應已有資料檔').not.toBeNull();
    const jsonBefore: unknown = JSON.parse(fileBefore!.toString('utf8'));

    // --- 關閉 App（不是 reload），以同一個資料目錄重開 ---
    await closeOnly(first);
    app = null;
    const second = await reopenApp(userDataDir);
    app = second.app;
    await waitReady(second.page);

    // 餐點庫、每個餐點的時段與清單順序都與關閉前完全相同（畫面）
    const after = await snapshotUi(second.page);
    expect(after).toEqual(before);

    // 資料檔內容也沒有因為只是開啟、瀏覽而改變
    const fileAfter = readBytes(userDataDir);
    expect(JSON.parse(fileAfter!.toString('utf8'))).toEqual(jsonBefore);

    // --- 重開後再新增：新餐點排在最後，原有順序不變 ---
    await addMealViaUi(second.page, '早餐', '燒餅', ['早餐']);
    await selectTab(second.page, '早餐');
    const rows = await rowsOf(second.page).evaluateAll((items) => items.map((item) => (item.textContent ?? '').trim()));
    expect(rows).toHaveLength(5);
    expect(rows.slice(0, 4)).toEqual(before.早餐.rows);
    expect(rows[4]).toContain('燒餅');
    expect(await badgeCount(second.page, '早餐')).toBe(5);
    // 其他時段不受影響
    expect(await badgeCount(second.page, '午餐')).toBe(2);
    expect(await badgeCount(second.page, '晚餐')).toBe(2);
    expect(await badgeCount(second.page, '宵夜')).toBe(3);
  } finally {
    cleanupError = await removeDir(app, userDataDir);
  }
  if (cleanupError) throw cleanupError;
});

test('未按新增就離開不保存', async () => {
  const userDataDir = makeUserDataDir();
  let app: ElectronApplication | null = null;
  let cleanupError: unknown;
  try {
    const first = await launchApp({ userDataDir, meals: [] });
    app = first.app;
    const { page } = first;
    await waitReady(page);

    // 先建立一筆「蛋餅」讓資料檔存在，才能比對「檔案沒有被改動」
    await addMealViaUi(page, '早餐', '蛋餅', ['早餐']);
    const baseline = readBytes(userDataDir);
    expect(baseline, '新增後應已有資料檔').not.toBeNull();

    // --- AC-11：輸入名稱與時段後，以「取消」「Esc」「✕」三種方式離開，每次都用不同的名稱 ---
    const leaveWays: { name: string; leave: (dialog: Locator) => Promise<void> }[] = [
      { name: '取消鈕餐點', leave: async (dialog) => cancelButton(dialog).click() },
      { name: 'Esc 餐點', leave: async () => page.keyboard.press('Escape') },
      { name: '叉叉餐點', leave: async (dialog) => closeButton(dialog).click() },
    ];
    for (const way of leaveWays) {
      await selectTab(page, '午餐');
      const dialog = await openDialog(page);
      await nameInput(dialog).fill(way.name);
      await periodBox(dialog, '晚餐').check();
      await expect(addButton(dialog)).toBeEnabled();
      await way.leave(dialog);
      await expect(dialog, `離開方式：${way.name}`).toBeHidden();
      await expect(page.getByText(way.name, { exact: true })).toHaveCount(0);
    }

    // 再開一次表單：上次輸入的內容不應殘留（回到預設：空名稱、只預勾目前時段）
    await selectTab(page, '午餐');
    const reopened = await openDialog(page);
    await expect(nameInput(reopened)).toHaveValue('');
    await expect(periodBox(reopened, '午餐')).toBeChecked();
    await expect(periodBox(reopened, '晚餐')).not.toBeChecked();
    await nameInput(reopened).fill('開著就關App');
    // 表單開著、名稱已輸入、按鈕可按，直接關閉 App（等同「離開」）
    await expect(addButton(reopened)).toBeEnabled();

    // 資料檔逐位元組沒變
    expect(readBytes(userDataDir)!.equals(baseline!)).toBe(true);

    // --- 關閉並以同一個資料目錄重開：只有「蛋餅」 ---
    await closeOnly(first);
    app = null;
    const second = await reopenApp(userDataDir);
    app = second.app;
    await waitReady(second.page);
    expect(await badgeCount(second.page, '早餐')).toBe(1);
    expect(await badgeCount(second.page, '午餐')).toBe(0);
    expect(await badgeCount(second.page, '晚餐')).toBe(0);
    expect(await badgeCount(second.page, '宵夜')).toBe(0);
    for (const label of LABELS) {
      await selectTab(second.page, label);
      for (const name of ['取消鈕餐點', 'Esc 餐點', '叉叉餐點', '開著就關App']) {
        await expect(second.page.getByText(name, { exact: true }), `${label}清單`).toHaveCount(0);
      }
    }
    await selectTab(second.page, '早餐');
    await expect(rowsOf(second.page)).toHaveCount(1);
    await expect(rowsOf(second.page).first()).toContainText('蛋餅');
    expect(readBytes(userDataDir)!.equals(baseline!)).toBe(true);
  } finally {
    cleanupError = await removeDir(app, userDataDir);
  }
  if (cleanupError) throw cleanupError;
});

test('寫入後資料檔完整且無暫存檔殘留', async () => {
  const userDataDir = makeUserDataDir();
  let app: ElectronApplication | null = null;
  let cleanupError: unknown;
  try {
    const launched = await launchApp({ userDataDir, meals: [] });
    app = launched.app;
    const { page } = launched;
    await waitReady(page);

    // 全新資料目錄：還沒新增過餐點時，不應憑空出現暫存檔
    expect(strayTempEntries(userDataDir)).toEqual([]);

    // --- AC-12：連續新增多筆，每一次寫入後資料檔都是完整可解析的 JSON、目錄中沒有暫存檔 ---
    const meals: { name: string; periods: Label[] }[] = [
      { name: '牛肉麵', periods: ['午餐', '晚餐'] },
      { name: '蛋餅', periods: ['早餐'] },
      { name: '鹹酥雞', periods: ['宵夜', '晚餐'] },
      { name: '水餃', periods: ['早餐', '午餐', '晚餐', '宵夜'] },
    ];
    for (const meal of meals) {
      await addMealViaUi(page, meal.periods[0], meal.name, meal.periods);
      // 新增成功後（畫面已出現），資料檔應已可解析並包含該名稱；寫入是非同步的，所以用 poll
      await expect
        .poll(() => {
          const bytes = readBytes(userDataDir);
          if (bytes === null) return 'missing';
          try {
            return collectStrings(JSON.parse(bytes.toString('utf8'))).includes(meal.name) ? 'ok' : 'no-name';
          } catch {
            return 'unparseable';
          }
        }, { message: `新增「${meal.name}」後資料檔應完整可解析並含有該名稱` })
        .toBe('ok');
      expect(strayTempEntries(userDataDir), `新增「${meal.name}」後目錄中的暫存檔`).toEqual([]);
      expect(strayTempEntriesDeep(userDataDir), `新增「${meal.name}」後（遞迴）暫存檔`).toEqual([]);
    }

    // 目錄中屬於 App 的只有兩個正式檔：hunger-meals.json（一般檔案）與種子寫入的 hunger-settings.json（契約 §2.7.1、§2.7.4），沒有任何其他項目
    expect(fs.statSync(mealsPath(userDataDir)).isFile()).toBe(true);
    expect(appFiles(userDataDir).all).toEqual([MEALS_FILE, SETTINGS_FILE]);
    expect(appFiles(userDataDir).unexpected, '沒有非預期的 hunger- 檔案').toEqual([]);

    // 所有新增的名稱都在檔案內，沒有多出不認得的字串（排除結構性字串：時段 id、版本字樣等）
    const strings = collectStrings(JSON.parse(fs.readFileSync(mealsPath(userDataDir), 'utf8')));
    for (const meal of meals) expect(strings).toContain(meal.name);

    // --- nameKey（比對用的鍵）不外洩到檔案與畫面：名稱以使用者輸入的去空白原字串儲存 ---
    await addMealViaUi(page, '午餐', ' Ｓｕｂｗａｙ ', ['午餐']);
    await expect
      .poll(() => collectStrings(JSON.parse(readBytes(userDataDir)!.toString('utf8'))).includes('Ｓｕｂｗａｙ'), {
        message: '全形英文名稱應以原字串（去前後空白）儲存',
      })
      .toBe(true);
    const savedStrings = collectStrings(JSON.parse(readBytes(userDataDir)!.toString('utf8')));
    expect(savedStrings.filter((s) => s === 'subway' || s === 'SUBWAY'), '比對用的鍵不得寫進檔案').toEqual([]);
    expect(savedStrings.filter((s) => s !== 'Ｓｕｂｗａｙ' && s.trim() === 'Ｓｕｂｗａｙ')).toEqual([]);
    await selectTab(page, '午餐');
    await expect(rowsOf(page).getByText('Ｓｕｂｗａｙ', { exact: true })).toHaveCount(1);
    expect(strayTempEntries(userDataDir)).toEqual([]);

    // --- 關閉 App 之後：檔案仍完整、仍沒有暫存檔 ---
    await closeOnly(launched);
    app = null;
    expect(() => JSON.parse(fs.readFileSync(mealsPath(userDataDir), 'utf8'))).not.toThrow();
    expect(strayTempEntries(userDataDir)).toEqual([]);
    expect(strayTempEntriesDeep(userDataDir)).toEqual([]);
  } finally {
    cleanupError = await removeDir(app, userDataDir);
  }
  if (cleanupError) throw cleanupError;
});

test('main 端拒絕不合規的新增請求', async () => {
  const userDataDir = makeUserDataDir();
  let app: ElectronApplication | null = null;
  let cleanupError: unknown;
  try {
    const first = await launchApp({ userDataDir, meals: [] });
    app = first.app;
    const { page } = first;
    await waitReady(page);

    // 先經由畫面建立一筆「Subway」（午餐），之後的不合規請求都不得改動資料檔
    await addMealViaUi(page, '午餐', 'Subway', ['午餐']);
    const baseline = readBytes(userDataDir);
    expect(baseline).not.toBeNull();

    // 前提：preload 有暴露新增 API（名稱與簽章為 QA 假設，見契約缺口）
    const probe = await callAddMeal(page, '', ['lunch']);
    expect(probe.available, 'window.hunger.addMeal 應存在（Issue §規則：preload 暴露「新增餐點（名稱、時段）」）').toBe(true);
    expect(readBytes(userDataDir)!.equals(baseline!)).toBe(true);

    // --- AC-13：renderer 直接呼叫 preload API，送出各種不合規的請求 ---
    const nineChars = '招牌紅燒半筋半肉麵'; // 9 個字
    const utf16Long = `a${'́'.repeat(64)}`; // 1 個字，但 UTF-16 長度 65
    const invalid: { title: string; name: unknown; periods: unknown }[] = [
      { title: '空名稱', name: '', periods: ['lunch'] },
      { title: '只有空白的名稱', name: '   ', periods: ['lunch'] },
      { title: '9 個字的名稱', name: nineChars, periods: ['lunch'] },
      { title: 'UTF-16 長度 65 的名稱', name: utf16Long, periods: ['lunch'] },
      { title: '與既有名稱只差大小寫', name: 'SUBWAY', periods: ['lunch'] },
      { title: '與既有名稱只差大小寫（小寫）', name: 'subway', periods: ['dinner'] },
      { title: '與既有名稱只差全形', name: 'ＳＵＢＷＡＹ', periods: ['lunch'] },
      { title: '與既有名稱只差全形小寫', name: 'ｓｕｂｗａｙ', periods: ['breakfast'] },
      { title: '與既有名稱只差前後空白', name: '  Subway  ', periods: ['lunch'] },
      { title: '未知時段值', name: '牛肉麵', periods: ['brunch'] },
      { title: '空時段陣列', name: '牛肉麵', periods: [] },
      { title: '已知與未知時段混合', name: '牛肉麵', periods: ['lunch', 'brunch'] },
      { title: '時段不是陣列', name: '牛肉麵', periods: 'lunch' },
      { title: '時段為 null', name: '牛肉麵', periods: null },
      { title: '名稱不是字串', name: 12345, periods: ['lunch'] },
      { title: '名稱為 null', name: null, periods: ['lunch'] },
      { title: '名稱為物件', name: { foo: 'bar' }, periods: ['lunch'] }, // 只用可序列化的資料；page.evaluate 不能傳函式
    ];
    for (const item of invalid) {
      const call = await callAddMeal(page, item.name, item.periods);
      expect(call.available, item.title).toBe(true);
      // 資料檔逐位元組不變（最直接的「不寫檔」證據）
      expect(readBytes(userDataDir)!.equals(baseline!), `${item.title}：資料檔不得改變`).toBe(true);
      expect(strayTempEntries(userDataDir), `${item.title}：不得留下暫存檔`).toEqual([]);
    }

    // 畫面上的餐點庫也沒有變（重新載入以取得 main 的真實狀態）
    await page.reload();
    await page.waitForLoadState('load');
    await waitReady(page);
    expect(await badgeCount(page, '早餐')).toBe(0);
    expect(await badgeCount(page, '午餐')).toBe(1);
    expect(await badgeCount(page, '晚餐')).toBe(0);
    expect(await badgeCount(page, '宵夜')).toBe(0);
    await selectTab(page, '午餐');
    await expect(rowsOf(page)).toHaveCount(1);
    await expect(rowsOf(page).first()).toContainText('Subway');

    // --- 對照組：同一個 API 送出合法請求會成功（證明上面的拒絕不是因為 API 壞掉或簽章猜錯） ---
    const ok = await callAddMeal(page, '牛肉麵', ['lunch', 'dinner']);
    expect(ok.outcome).toBe('returned');
    await expect
      .poll(() => collectStrings(JSON.parse(readBytes(userDataDir)!.toString('utf8'))).includes('牛肉麵'), {
        message: '合法請求應寫入資料檔',
      })
      .toBe(true);
    expect(strayTempEntries(userDataDir)).toEqual([]);

    // 重開後：Subway（午餐）與牛肉麵（午、晚），沒有任何不合規的項目
    await closeOnly(first);
    app = null;
    const second = await reopenApp(userDataDir);
    app = second.app;
    await waitReady(second.page);
    expect(await badgeCount(second.page, '午餐')).toBe(2);
    expect(await badgeCount(second.page, '晚餐')).toBe(1);
    expect(await badgeCount(second.page, '早餐')).toBe(0);
    expect(await badgeCount(second.page, '宵夜')).toBe(0);
    const strings = collectStrings(JSON.parse(readBytes(userDataDir)!.toString('utf8')));
    for (const bad of ['', '   ', nineChars, utf16Long, 'SUBWAY', 'subway', 'ＳＵＢＷＡＹ', 'ｓｕｂｗａｙ', '  Subway  ', 'brunch']) {
      expect(strings, `資料檔不得含不合規的值 ${JSON.stringify(bad)}`).not.toContain(bad);
    }
  } finally {
    cleanupError = await removeDir(app, userDataDir);
  }
  if (cleanupError) throw cleanupError;
});

test('資料檔損毀時不被覆寫', async () => {
  const userDataDir = makeUserDataDir();
  let app: ElectronApplication | null = null;
  let cleanupError: unknown;
  try {
    // --- AC-14：資料檔是「非 JSON」的內容（含不是合法 UTF-8 的位元組，避免被誤判為文字） ---
    const corrupt = Buffer.concat([Buffer.from('這不是 JSON {{{ [1,2,'), Buffer.from([0xff, 0xfe, 0x00, 0x7b]), Buffer.from('\n')]);
    fs.writeFileSync(mealsPath(userDataDir), corrupt);
    const mtimeBefore = fs.statSync(mealsPath(userDataDir)).mtimeMs;

    const launched = await launchApp({ userDataDir, mainScreen: false });
    app = launched.app;
    const { page } = launched;

    // 給 App 啟動與讀檔的時間；之後逐一嘗試「任何管道」新增
    await page.waitForTimeout(1500);
    expect(readBytes(userDataDir)!.equals(corrupt), '只是開啟 App，資料檔就不得被改動').toBe(true);

    // 管道一：preload API（嚴格：不論 API 怎麼拒絕，檔案都必須不變）
    const apiCall = await callAddMeal(page, '牛肉麵', ['lunch']);
    expect(apiCall.available, 'window.hunger.addMeal 應存在').toBe(true);
    await page.waitForTimeout(500);
    expect(readBytes(userDataDir)!.equals(corrupt), 'API 新增後資料檔不得被改動').toBe(true);

    // 管道二：畫面（寬鬆：讀取失敗畫面屬 #25，做不到就算了；做得到的話一樣不得改動檔案）
    const trigger = triggerOf(page);
    if (await trigger.isVisible().catch(() => false)) {
      await trigger.click({ timeout: 2000 }).catch(() => undefined);
      const dialog = dialogOf(page);
      if (await dialog.isVisible().catch(() => false)) {
        await nameInput(dialog).fill('牛肉麵').catch(() => undefined);
        const submit = addButton(dialog);
        if (await submit.isEnabled().catch(() => false)) await submit.click({ timeout: 2000 }).catch(() => undefined);
      }
    }
    await page.waitForTimeout(500);

    // 資料檔逐位元組與開啟前相同，沒有被覆寫成空資料庫
    const after = readBytes(userDataDir);
    expect(after, '資料檔不得被刪除').not.toBeNull();
    expect(after!.equals(corrupt)).toBe(true);
    expect(fs.statSync(mealsPath(userDataDir)).mtimeMs).toBe(mtimeBefore);
    // 沒有暫存檔、備份檔或「搬走重建」的痕跡
    expect(strayTempEntries(userDataDir)).toEqual([]);
    expect(strayTempEntriesDeep(userDataDir)).toEqual([]);

    // 關閉 App 後再確認一次（排除「結束時才寫入」）
    await closeOnly(launched);
    app = null;
    expect(readBytes(userDataDir)!.equals(corrupt)).toBe(true);
    expect(strayTempEntries(userDataDir)).toEqual([]);
  } finally {
    cleanupError = await removeDir(app, userDataDir);
  }
  if (cleanupError) throw cleanupError;
});

test('讀檔錯誤不是 ENOENT 時不當成空餐點庫', async () => {
  const userDataDir = makeUserDataDir();
  let app: ElectronApplication | null = null;
  let cleanupError: unknown;
  try {
    // --- AC-18：hunger-meals.json 的位置是一個資料夾（讀檔錯誤為 EISDIR，不是 ENOENT） ---
    const dirAsFile = mealsPath(userDataDir);
    fs.mkdirSync(dirAsFile);
    const sentinel = path.join(dirAsFile, 'keep.txt');
    fs.writeFileSync(sentinel, '使用者放在這裡的檔案');
    const sentinelBytes = fs.readFileSync(sentinel);
    const listing = (): string[] => fs.readdirSync(dirAsFile).sort();
    expect(listing()).toEqual(['keep.txt']);

    const launched = await launchApp({ userDataDir, mainScreen: false });
    app = launched.app;
    const { page } = launched;
    await page.waitForTimeout(1500);

    // 嘗試新增：preload API（嚴格）
    const apiCall = await callAddMeal(page, '牛肉麵', ['lunch']);
    expect(apiCall.available, 'window.hunger.addMeal 應存在').toBe(true);
    await page.waitForTimeout(500);

    // 嘗試新增：畫面（寬鬆；讀取失敗畫面屬 #25）
    const trigger = triggerOf(page);
    if (await trigger.isVisible().catch(() => false)) {
      await trigger.click({ timeout: 2000 }).catch(() => undefined);
      const dialog = dialogOf(page);
      if (await dialog.isVisible().catch(() => false)) {
        await nameInput(dialog).fill('牛肉麵').catch(() => undefined);
        const submit = addButton(dialog);
        if (await submit.isEnabled().catch(() => false)) await submit.click({ timeout: 2000 }).catch(() => undefined);
      }
    }
    await page.waitForTimeout(500);

    // 該資料夾與其內容沒有被改動：仍是資料夾（沒被刪除或換成檔案）、內容原樣、沒有新增項目
    expect(fs.statSync(dirAsFile).isDirectory(), 'hunger-meals.json 仍應是資料夾').toBe(true);
    expect(listing()).toEqual(['keep.txt']);
    expect(fs.readFileSync(sentinel).equals(sentinelBytes)).toBe(true);
    // 沒有暫存檔（含試圖 rename 到資料夾位置失敗後殘留的暫存檔）
    expect(strayTempEntries(userDataDir)).toEqual([]);
    expect(strayTempEntriesDeep(userDataDir)).toEqual([]);

    // 關閉 App 後再確認一次
    await closeOnly(launched);
    app = null;
    expect(fs.statSync(dirAsFile).isDirectory()).toBe(true);
    expect(listing()).toEqual(['keep.txt']);
    expect(fs.readFileSync(sentinel).equals(sentinelBytes)).toBe(true);
    expect(strayTempEntries(userDataDir)).toEqual([]);
  } finally {
    cleanupError = await removeDir(app, userDataDir);
  }
  if (cleanupError) throw cleanupError;
});
