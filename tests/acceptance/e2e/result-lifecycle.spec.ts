// QA 驗收測試：Issue #20 AC-1 至 AC-19（皆為 integration，沒有單元測試；測試名稱與 Issue「驗收測試」欄逐字一致）
// AC-12～AC-17（2026-12-26，契約批次 qa-sync，Q-05）：原本以「額外：」前綴列出的六個測試已去掉前綴，與 Issue 驗收測試欄一致。
// AC-18（2026-12-26，契約批次 qa-sync，U-05）：結果保留彈窗關閉後的焦點（刪除其他餐點造成 → 相鄰列「刪除」；彈窗「新增午餐餐點」開表單後取消 → 結果卡內「＋ 新增午餐餐點」）。
// AC-19（2026-12-26，契約 v3.4 §7.6，缺口 (b)）：檔尾的 integration 測試，結果卡內「＋ 新增午餐餐點」與結果保留彈窗兩個入口各一次（各自全新啟動）。
// 依據：Issue #20「規則或規格」「錯誤與邊界情境」「驗收條件」「驗收測試」；
//       設計稿 docs/design/exports/04、01、29、30、45 與 docs/design/README.md §4.2「結果卡生命週期（G5）」、§4.4、§8.3、§8.4。
//
// 啟動方式（Amber 裁決）：所有測試只經由 launchWithMeals() 啟動並準備初始狀態。
//   目前實作＝全新 userData 目錄＋經畫面新增餐點。日後 Spec 定義「測試啟動契約」
//   （餐點庫 JSON 種子＋引導完成標記＋關閉不足彈窗的 helper）後，只需要改 launchWithMeals() 這一個函式。
//   重開 App（AC-3）也走同一個函式：傳入 userDataDir 即沿用該目錄，不再新建。
//   #14 的「不足 3 個」彈窗會在空時段跳出擋住操作：launchWithMeals() 與 selectTab() 內以 dismissAnyPopup() 寬鬆處理
//   （若出現「〇〇還不能轉盤」或「〇〇只剩 K 個餐點」彈窗就按「稍後再說」，沒出現就繼續）；#21 首次引導若出現也在 launchWithMeals() 內處理。
//   meals 是依建立順序排列的 { name, periods }[]（一個餐點可勾多個時段），與 #16–#19 的 launchWithMeals 同形。
//
// 轉盤結果是隨機的，而且目前沒有「亂數種子」契約（缺口）。本檔的處理方式：
//   - 不需要特定結果的測試（AC-1、AC-2、AC-4、AC-6、AC-7…）：依實際轉出的結果「動態」決定要編輯、刪除哪一個「其他」餐點，不會機率性失敗。
//   - 一定要特定結果的測試（AC-5 要讓午餐與晚餐的結果都是同一個餐點；E5 要讓結果不是某個餐點；E7 要轉到指定名稱）：
//     用「重轉直到」。每次轉到目標的機率為 1/3（三個餐點）；最多轉 40 次，仍轉不到的機率 (2/3)^40 ≈ 9×10^-8，可忽略。
//     「不是某個餐點」的目標機率為 2/3，失敗機率更低。
//   - 轉盤一律用減少動畫（page.emulateMedia({ reducedMotion: 'reduce' })），結果在按下後立即出現，不必等 3 秒動畫。
//
// 假設（Issue 未明確定義，採最保守寫法；見 QA 回報的「契約缺口」）：
//  - 時段分頁沿用 #11（role 為 tab、面板標題「〇〇的餐點」）；新增餐點沿用 #12（dialog「新增餐點」、textbox「餐點名稱」、
//    時段 checkbox、button「＋ 新增」）；清單列＝role 為 listitem 的元素；「轉盤！／再轉一次」按鈕與 aria-live「〇〇就吃：名稱」沿用 #13；
//    未轉過的佔位文字「還沒有結果」沿用 #13；不足彈窗與頁內提示沿用 #14。
//    編輯入口「編輯 X」、dialog「編輯餐點」、button「✓ 儲存」沿用 #16；刪除入口「刪除 X」、dialog「刪除「X」？」、button「刪除」沿用 #17；
//    撞名流程 dialog「修改既有餐點」、button「✓ 儲存時段」沿用 #18；儲存失敗的錯誤框（dialog 內 role="alert"）沿用 #19。
//  - 「結果卡上有可點擊的結果」＝畫面上（對話框以外）有 aria-label 為「在 Google Maps 搜尋 名稱」的 button（設計 README §4.3 的 Google Maps 點擊區），
//    其文字含「〇〇就吃」。「沒有可點擊的結果」＝這種 button 的數量為 0。結果的名稱與時段取自這個 button，並與 aria-live 朗讀的內容交叉比對。
//  - 清單「本次結果」高亮＝結果餐點所在的清單列（listitem）文字中含「本次結果」（設計 README §4.2 停下後第 3 點）；其他列不含。
//    DOM 形式 Issue 沒有定義（文字節點、徽章…），本檔只假設列的文字含這四個字。
//  - 不足 3 個且保留結果（第三種外觀）：
//    「再轉一次」是 disabled 的 button（不接受只靠 aria-disabled），aria-describedby 指向的元素文字為「還差 N 個才能轉」、14px；
//    原因文字在按鈕下方（水平方向與按鈕重疊）；按鈕自己的框線是 dashed（Issue：「虛線、灰底」）。
//    結果卡內「＋ 新增〇〇餐點」按鈕＝結果區（Google Maps 點擊區與「再轉一次」的最近共同祖先）內名稱符合 /^[＋+]?\s*新增〇〇餐點$/ 的 button，
//    背景色為白色 rgb(255, 255, 255)（Issue：次要（白底）按鈕）。
//    轉盤區文字「〇〇目前 K 個餐點」「還差 N 個才能再轉」各自以子字串比對（兩行可能是不同元素或同一元素的兩行）；轉盤不畫扇區
//    （沿用 #13 的假設：扇區名稱是文字節點，不在清單列、對話框、分頁、按鈕、aria-live 內，字級 ≤ 20px）。
//    清單的虛線列「還需要第 j 個餐點」（j = K+1…3）沿用 #14：文字所在元素或其祖先（最多 5 層、到清單列為止）有 dashed 框線。
//    「時段分頁徽章變紅」「停用虛線圓」沒有可靠的偵測方式，不斷言（見缺口表）。
//  - 結果保留彈窗：名稱含「〇〇只剩 K 個餐點」的 dialog；內文以對話框文字比對；按鈕「稍後再說」「＋ 新增〇〇餐點」（容許名稱不帶「＋」），
//    後者為預設焦點（沿用 #14 彈窗的作法）。
//  - 「儲存前後目前時段都不足 3 個」的情況（AC-9 刪結果本身：午餐由 2 個變 1 個）Issue 沒定義是否再跳窗，
//    所以那一步以 dismissAnyPopup() 寬鬆處理，不斷言有沒有跳窗。
//  - 精簡版（AC-11）以 `BrowserWindow.setContentSize(1024, 720)` 設定內容區（#13 同一手段），並驗證 window.innerWidth = 1024。
//    Issue 的數字：結果區高 136、停用「再轉一次」與「新增〇〇餐點」各 44 高、右欄寬 150（本檔假設兩個按鈕的寬度就是右欄寬，容許 ±2）。
//    「分隔線 2×104」沒有可定位的元素，不斷言。
//  - 結果只存在記憶體（AC-3）：重開前資料夾內除了 hunger-meals.json 以外沒有任何檔案含有結果名稱（UTF-8 或 UTF-16LE），
//    且轉盤本身不改變 hunger-meals.json 的位元組。
//  - 寫入失敗的製造方式沿用 #19（Windows：資料檔設唯讀；其他平台：userData 目錄設為不可寫；closeApp() 刪目錄前一律先解除）。
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { _electron as electron, expect, test } from '@playwright/test';
import type { ElectronApplication, Locator, Page } from '@playwright/test';

interface Launched {
  app: ElectronApplication;
  page: Page;
  userDataDir: string;
}

const LABELS = ['早餐', '午餐', '晚餐', '宵夜'] as const;
type Label = (typeof LABELS)[number];

const SPIN = '轉盤！';
const RESPIN = '再轉一次';
const SPINNING = '轉動中…';
const PLACEHOLDER = '還沒有結果';
const HIGHLIGHT = '本次結果';
const MEALS_FILE = 'hunger-meals.json';

interface Size {
  width: number;
  height: number;
}
const WIDE: Size = { width: 1280, height: 800 };
const CONTENT_1024: Size = { width: 1024, height: 720 };

// 各時段的餐點（名稱都不超過 8 個字；同一個名稱不跨時段，需要跨時段時在 meals 裡明確勾選多個時段）
const BREAKFAST = ['蛋餅', '飯糰', '豆漿'] as const;
const LUNCH = ['牛肉麵', '滷肉飯', '排骨飯'] as const;
const DINNER = ['鍋貼', '水餃', '炒麵'] as const;
const NIGHT = ['鹹酥雞', '滷味', '燒仙草'] as const;

interface MealSeed {
  name: string;
  periods: readonly Label[];
}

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
  // 沿用既有的 userData 目錄（重開 App 用）；不指定就建立全新的暫存目錄
  userDataDir?: string;
}

// 啟動 App 並準備初始狀態。目前：全新 userData＋經畫面新增餐點；日後換成「餐點庫種子＋引導完成標記」時只改這裡。
async function launchWithMeals(plan: LaunchPlan): Promise<Launched> {
  const userDataDir = plan.userDataDir ?? fs.mkdtempSync(path.join(os.tmpdir(), 'hunger-e2e-'));
  const env: Record<string, string> = {};
  for (const [key, value] of Object.entries(process.env)) {
    if (value !== undefined) env[key] = value;
  }
  // 不要讓外部環境影響測試：故障注入一律不開（本檔的失敗由資料檔／目錄權限造成）；ELECTRON_RUN_AS_NODE 會讓 Electron 變成純 Node。
  delete env.HUNGER_TEST_FAULTS;
  delete env.ELECTRON_RUN_AS_NODE;
  env.HUNGER_TEST_USER_DATA_DIR = userDataDir;

  const app = await electron.launch({ args: ['.'], cwd: process.cwd(), env });
  const launched: Launched = { app, page: await app.firstWindow(), userDataDir };
  try {
    const { page } = launched;
    await page.waitForLoadState('load');
    // 一般動畫為預設：不受執行機器的「顯示動畫」系統設定影響（轉盤的測試再用 spinOnce 切成減少動畫）
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await expect(page.getByRole('tab')).toHaveCount(4);
    await resizeContent(app, page, plan.size ?? WIDE);

    // 預留：#21 首次引導若出現，在這裡跳過。
    // #14：開啟時預選時段不足 3 個會跳出彈窗擋住操作；若出現就按「稍後再說」（資料載入需要一點時間，所以多等一下）。
    await dismissAnyPopup(page, 1500);

    // 在開啟時的時段直接新增（表單的時段勾選由 addMealHere 明確設定，不依賴預勾的時段）
    for (const meal of plan.meals) await addMealHere(page, meal.name, meal.periods);

    const target = plan.tab ?? plan.meals[0]?.periods[0];
    if (target !== undefined) await selectTab(page, target);
  } catch (error) {
    await closeApp(launched);
    throw error;
  }
  return launched;
}

// 只關閉 App，不刪目錄（需要重開的測試用）
async function closeOnly({ app }: Launched): Promise<void> {
  await app.close().catch(() => undefined);
}

// 關閉 App 並刪除暫存目錄（刪除前先解除寫入封鎖）。清理失敗時「回傳」錯誤而不是拋出（理由同 skeleton.spec.ts：
// finally 中拋出會蓋掉 try 區塊內原本的斷言錯誤）。呼叫端的寫法：
//   finally { cleanupError = await closeApp(launched); }
//   if (cleanupError) throw cleanupError;
async function closeApp(launched: Launched): Promise<unknown> {
  await closeOnly(launched);
  try {
    allowWrites(launched.userDataDir);
    fs.rmSync(launched.userDataDir, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
    return undefined;
  } catch (error) {
    console.warn(`清理暫存目錄失敗：${launched.userDataDir}`, error);
    return error;
  }
}

async function resizeContent(app: ElectronApplication, page: Page, size: Size): Promise<void> {
  await app.evaluate(({ BrowserWindow }, s) => {
    BrowserWindow.getAllWindows()[0].setContentSize(s.width, s.height);
  }, size);
  await expect
    .poll(() => page.evaluate(() => [window.innerWidth, window.innerHeight]), { message: '內容區尺寸應等於設定值' })
    .toEqual([size.width, size.height]);
}

// ---------- 製造與解除寫入失敗（沿用 #19） ----------

// 讓之後的寫入失敗（資料檔必須已存在，也就是至少新增過一個餐點）
function blockWrites(userDataDir: string): void {
  const file = path.join(userDataDir, MEALS_FILE);
  if (!fs.existsSync(file)) throw new Error('資料檔尚未建立，無法製造寫入失敗（launchWithMeals 至少要新增一個餐點）');
  if (process.platform === 'win32') fs.chmodSync(file, 0o444);
  else fs.chmodSync(userDataDir, 0o555);
}

// 解除封鎖，讓之後的寫入成功
function allowWrites(userDataDir: string): void {
  if (!fs.existsSync(userDataDir)) return;
  const file = path.join(userDataDir, MEALS_FILE);
  if (process.platform === 'win32') {
    if (fs.existsSync(file)) fs.chmodSync(file, 0o666);
  } else {
    fs.chmodSync(userDataDir, 0o755);
  }
}

// ---------- 不足彈窗（#14 的「還不能轉盤」與本 Issue 的「只剩 K 個餐點」） ----------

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

// 切到「已知有 3 個以上餐點」的時段：嚴格要求不跳窗
async function selectEnoughTab(page: Page, label: Label): Promise<void> {
  await tabOf(page, label).click();
  await expect(page.getByText(`${label}的餐點`, { exact: true })).toBeVisible();
  await expectNoPopup(page, `切到餐點足夠的「${label}」不應跳窗`);
}

// 目前時段清單由上往下的餐點列文字（含時段標籤），不含對話框內的清單
async function rowTexts(page: Page): Promise<string[]> {
  return page
    .locator('[role="listitem"], li')
    .evaluateAll((rows) =>
      rows.filter((row) => row.closest('[role="dialog"], dialog') === null).map((row) => (row.textContent ?? '').trim()),
    );
}

function squash(text: string): string {
  return text.replace(/\s+/g, '');
}

// 清單列上的餐點名稱（去掉時段標籤、「本次結果」與空白）
async function rowNames(page: Page): Promise<string[]> {
  return (await rowTexts(page)).map((text) => squash(text.replace(HIGHLIGHT, '').replace(/(早餐|午餐|晚餐|宵夜)/g, '')));
}

// 清單中標了「本次結果」的列的餐點名稱
async function highlightedNames(page: Page): Promise<string[]> {
  const texts = await rowTexts(page);
  return texts
    .filter((text) => text.includes(HIGHLIGHT))
    .map((text) => squash(text.replace(HIGHLIGHT, '').replace(/(早餐|午餐|晚餐|宵夜)/g, '')));
}

// 時段分頁上的計數徽章（分頁文字裡最後一組數字）
async function badgeCount(page: Page, label: Label): Promise<number | null> {
  return tabOf(page, label).evaluate((el) => {
    const matches = (el.textContent ?? '').match(/\d+/g);
    return matches === null ? null : Number(matches[matches.length - 1]);
  });
}

// ---------- 資料檔 ----------

function readMealsBytes(userDataDir: string): Buffer | null {
  const file = path.join(userDataDir, MEALS_FILE);
  return fs.existsSync(file) ? fs.readFileSync(file) : null;
}

// 遞迴找出內容含有任一指定字串（UTF-8 或 UTF-16LE）的檔案（餐點庫本身除外）；讀不到的檔案略過
function filesContaining(root: string, needles: readonly string[]): string[] {
  const patterns = needles.flatMap((needle) => [Buffer.from(needle, 'utf8'), Buffer.from(needle, 'utf16le')]);
  const found: string[] = [];
  const walk = (dir: string): void => {
    let entries: fs.Dirent[];
    try {
      entries = fs.readdirSync(dir, { withFileTypes: true });
    } catch {
      return;
    }
    for (const entry of entries) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        walk(full);
      } else if (entry.isFile() && !(dir === root && entry.name === MEALS_FILE)) {
        try {
          const content = fs.readFileSync(full);
          if (patterns.some((pattern) => content.includes(pattern))) found.push(path.relative(root, full));
        } catch {
          // 被 Chromium 鎖住或無法讀取的檔案略過
        }
      }
    }
  };
  walk(root);
  return found.sort();
}

// ---------- 表單：新增、撞名修改、編輯 ----------

function addDialogOf(page: Page): Locator {
  return page.getByRole('dialog', { name: '新增餐點' });
}

function modifyDialogOf(page: Page): Locator {
  return page.getByRole('dialog', { name: '修改既有餐點' });
}

function formDialog(page: Page): Locator {
  return page.getByRole('dialog', { name: /^(新增餐點|修改既有餐點)$/ });
}

function editDialogOf(page: Page): Locator {
  return page.getByRole('dialog', { name: '編輯餐點' });
}

function nameInput(dialog: Locator): Locator {
  return dialog.getByRole('textbox', { name: '餐點名稱' });
}

// 時段 checkbox：名稱容許帶有「新加」（撞名狀態下標籤在 label 內時會被算進無障礙名稱）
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

function saveEditButton(dialog: Locator): Locator {
  return dialog.getByRole('button', { name: /^[✓✔]?\s*儲存$/ });
}

function savePeriodsButton(dialog: Locator): Locator {
  return dialog.getByRole('button', { name: /^[✓✔]?\s*儲存時段$/ });
}

function cancelButton(dialog: Locator): Locator {
  return dialog.getByRole('button', { name: '取消', exact: true });
}

// 在目前正在看的時段開啟新增表單（尚未輸入）
async function openAdd(page: Page): Promise<Locator> {
  await page.getByRole('button', { name: '新增餐點', exact: true }).click();
  const dialog = formDialog(page);
  await expect(dialog).toBeVisible();
  return dialog;
}

// 在目前正在看的時段新增一個勾指定時段的餐點（launchWithMeals、AC-8、E3 使用；名稱必須不與既有餐點同名）
async function addMealHere(page: Page, name: string, periods: readonly Label[]): Promise<void> {
  const dialog = await openAdd(page);
  await expect(addDialogOf(page)).toBeVisible();
  await nameInput(dialog).fill(name);
  await setPeriods(dialog, periods);
  const add = addButton(dialog);
  await expect(add).toBeEnabled();
  await add.click();
  await expect(dialog).toBeHidden();
}

// 開啟某個餐點的編輯表單（餐點必須在目前時段的清單中）
async function openEdit(page: Page, name: string): Promise<Locator> {
  await page.getByRole('button', { name: `編輯 ${name}`, exact: true }).click();
  const dialog = editDialogOf(page);
  await expect(dialog).toBeVisible();
  return dialog;
}

// 編輯某個餐點並儲存成功（表單關閉才算完成）
async function editAndSave(page: Page, name: string, change: (dialog: Locator) => Promise<void>): Promise<void> {
  const dialog = await openEdit(page, name);
  await change(dialog);
  const save = saveEditButton(dialog);
  await expect(save).toBeEnabled();
  await save.click();
  await expect(dialog).toBeHidden();
}

async function renameMeal(page: Page, name: string, newName: string): Promise<void> {
  await editAndSave(page, name, async (dialog) => {
    await nameInput(dialog).fill(newName);
  });
}

// ---------- 刪除確認 ----------

function deleteDialogOf(page: Page, name: string): Locator {
  return page.getByRole('dialog', { name: `刪除「${name}」？` });
}

function confirmDeleteButton(dialog: Locator): Locator {
  return dialog.getByRole('button', { name: '刪除', exact: true });
}

// 開啟某個餐點的刪除確認（餐點必須在目前時段的清單中）
async function openDelete(page: Page, name: string): Promise<Locator> {
  await page.getByRole('button', { name: `刪除 ${name}`, exact: true }).click();
  const dialog = deleteDialogOf(page, name);
  await expect(dialog).toBeVisible();
  return dialog;
}

// 刪除某個餐點並確認成功（確認框關閉才算完成；之後可能跳出不足彈窗，由呼叫端處理）
async function deleteMeal(page: Page, name: string): Promise<void> {
  const dialog = await openDelete(page, name);
  await confirmDeleteButton(dialog).click();
  await expect(dialog).toBeHidden();
}

// ---------- 轉盤與結果 ----------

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

// 讀取結果卡上「可點擊的結果」（Google Maps 點擊區，見檔頭假設）；沒有就回傳 null。對話框內的按鈕不算。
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

function spinOrRespin(page: Page): Locator {
  return page.getByRole('button', { name: /^(轉盤！|再轉一次)$/ });
}

// 用減少動畫轉一次：結果在按下後立即出現（等 250ms 讓淡入結束後再讀）。回傳轉出的結果，並確認「朗讀」與「結果卡」一致。
async function spinOnce(page: Page): Promise<MealResult> {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const button = spinOrRespin(page);
  await expect(button).toBeEnabled();
  await button.click();
  await expect
    .poll(() => readHeard(page), { timeout: 2000, message: '應出現結果「〇〇就吃：名稱」' })
    .not.toBeNull();
  await page.waitForTimeout(250);
  const heard = await readHeard(page);
  expect(heard, '朗讀的結果').not.toBeNull();
  const shown = await readResult(page);
  expect(shown, '結果卡上應有可點擊的結果，且與朗讀的內容相同').toEqual(heard);
  if (heard === null) throw new Error('unreachable');
  return heard;
}

// 反覆轉到符合條件為止（機率與次數見檔頭）
async function spinUntil(page: Page, accept: (result: MealResult) => boolean, what: string, maxSpins = 40): Promise<MealResult> {
  for (let i = 0; i < maxSpins; i++) {
    const result = await spinOnce(page);
    if (accept(result)) return result;
  }
  throw new Error(`轉了 ${maxSpins} 次仍沒有轉到${what}`);
}

// 從候選餐點中挑一個「不是結果」的餐點（動態決定要動哪一個「其他餐點」）
function pickOther(names: readonly string[], resultName: string): string {
  const other = names.find((name) => name !== resultName);
  if (other === undefined) throw new Error('沒有其他餐點可挑');
  return other;
}

// 結果卡顯示指定結果（時段、名稱），清單高亮該列
async function expectResult(page: Page, expected: MealResult, where: string): Promise<void> {
  await expect
    .poll(() => readResult(page), { timeout: 3000, message: `${where}：結果卡應顯示「${expected.label}就吃：${expected.name}」` })
    .toEqual(expected);
  await expect(page.getByText(`${expected.label}就吃`, { exact: true }), `${where}：結果卡應有「${expected.label}就吃」`).toBeVisible();
}

// 沒有任何可點擊的結果，清單沒有「本次結果」
async function expectNoResult(page: Page, where: string): Promise<void> {
  await expect.poll(() => readResult(page), { timeout: 3000, message: `${where}：不應有可點擊的結果` }).toBeNull();
  await expect(page.getByText(/^(早餐|午餐|晚餐|宵夜)就吃$/), `${where}：不應有「〇〇就吃」`).toHaveCount(0);
  expect(await highlightedNames(page), `${where}：清單不應有「本次結果」`).toEqual([]);
}

// 該時段足夠（≥ 3 個）而且尚未轉過（或結果已清除）：虛線佔位「還沒有結果」，「轉盤！」可按
async function expectIdle(page: Page, where: string): Promise<void> {
  await expect(page.getByText(PLACEHOLDER, { exact: true }), `${where}：應回到「${PLACEHOLDER}」`).toBeVisible();
  await expect(page.getByRole('button', { name: SPIN, exact: true }), `${where}：「轉盤！」可按`).toBeEnabled();
  await expect(page.getByRole('button', { name: RESPIN, exact: true })).toHaveCount(0);
}

// 目前畫面完全沒有任何不足 3 個的提示（彈窗必須已關閉；沿用 #14）
async function expectNoNotEnoughHints(page: Page): Promise<void> {
  await expect(page.getByText('至少需要 3 個餐點才能轉盤', { exact: true })).toHaveCount(0);
  await expect(page.getByText(/^還差 [123] 個(才能轉|才能再轉)?$/)).toHaveCount(0);
  await expect(page.getByText(/^還需要第 [123] 個餐點$/)).toHaveCount(0);
  await expect(page.getByText(/(早餐|午餐|晚餐|宵夜)目前 \d+ 個餐點/)).toHaveCount(0);
}

function cardAddButton(page: Page, label: Label): Locator {
  return page.getByRole('button', { name: new RegExp(`^[＋+]?\\s*新增${label}餐點$`) });
}

// 一般外觀的結果卡（04／41）：結果在、「再轉一次」可按、沒有「新增〇〇餐點」、沒有任何不足提示（彈窗必須已關閉）
async function expectNormalCard(page: Page, label: Label, result: MealResult, where: string): Promise<void> {
  await expectResult(page, result, where);
  const respin = page.getByRole('button', { name: RESPIN, exact: true });
  await expect(respin, `${where}：「再轉一次」可按`).toBeEnabled();
  await expect(respin).toHaveJSProperty('disabled', false);
  await expect(cardAddButton(page, label), `${where}：結果卡內不應有「新增${label}餐點」`).toHaveCount(0);
  await expectNoNotEnoughHints(page);
  expect(await highlightedNames(page), `${where}：清單該列高亮「本次結果」`).toEqual([result.name]);
}

// ---------- 版面量測與扇區 ----------

interface Rect {
  left: number;
  right: number;
  top: number;
  bottom: number;
  width: number;
  height: number;
}

interface KeptMetrics {
  region: Rect;
  maps: Rect;
  respin: Rect;
  respinDashed: boolean;
  add: Rect | null;
  addBackground: string | null;
  reasonText: string | null;
  reasonFontSize: number | null;
  reason: Rect | null;
  name: { rect: Rect; fontSize: number; truncated: boolean } | null;
  pageOverflowsX: boolean;
  innerWidth: number;
}

// 結果保留但不足時的結果區量測：結果區＝「Google Maps 點擊區」與「再轉一次」的最近共同祖先；對話框內的元素不算
async function keptMetrics(page: Page, resultName: string): Promise<KeptMetrics | null> {
  return page.evaluate((wanted) => {
    const norm = (text: string | null): string => (text ?? '').replace(/\s+/g, ' ').trim();
    const visible = (element: Element): boolean =>
      element.getClientRects().length > 0 && getComputedStyle(element).visibility !== 'hidden';
    const rectOf = (element: Element): Rect => {
      const r = element.getBoundingClientRect();
      return { left: r.left, right: r.right, top: r.top, bottom: r.bottom, width: r.width, height: r.height };
    };
    const ownText = (element: Element): string =>
      Array.from(element.childNodes)
        .filter((node) => node.nodeType === Node.TEXT_NODE)
        .map((node) => node.textContent ?? '')
        .join('')
        .trim();
    const buttons = Array.from(document.querySelectorAll('button')).filter(
      (button) => visible(button) && button.closest('[role="dialog"], dialog') === null,
    );
    const maps = buttons.find((button) => (button.getAttribute('aria-label') ?? '').startsWith('在 Google Maps 搜尋 '));
    const respin = buttons.find((button) => norm(button.textContent) === '再轉一次');
    if (maps === undefined || respin === undefined) return null;
    let found: Element | null = maps.parentElement;
    while (found !== null && !found.contains(respin)) found = found.parentElement;
    if (found === null) return null;
    const region: Element = found;

    const add = buttons.find(
      (button) => region.contains(button) && /^[＋+]?\s*新增(早餐|午餐|晚餐|宵夜)餐點$/.test(norm(button.textContent)),
    );
    const ids = (respin.getAttribute('aria-describedby') ?? '').split(/\s+/).filter((id) => id !== '');
    const reason = ids.map((id) => document.getElementById(id)).find((element) => element !== null) ?? null;
    const nameElement = Array.from(maps.querySelectorAll('*')).find((element) => ownText(element) === wanted);
    const respinStyle = getComputedStyle(respin);
    const sides = ['Top', 'Right', 'Bottom', 'Left'] as const;
    const respinDashed = sides.some(
      (side) => respinStyle[`border${side}Style`] === 'dashed' && parseFloat(respinStyle[`border${side}Width`]) > 0,
    );
    const root = document.documentElement;
    return {
      region: rectOf(region),
      maps: rectOf(maps),
      respin: rectOf(respin),
      respinDashed,
      add: add === undefined ? null : rectOf(add),
      addBackground: add === undefined ? null : getComputedStyle(add).backgroundColor,
      reasonText: reason === null ? null : norm(reason.textContent),
      reasonFontSize: reason === null ? null : parseFloat(getComputedStyle(reason).fontSize),
      reason: reason === null ? null : rectOf(reason),
      name:
        nameElement === undefined
          ? null
          : {
              rect: rectOf(nameElement),
              fontSize: parseFloat(getComputedStyle(nameElement).fontSize),
              truncated:
                getComputedStyle(nameElement).textOverflow === 'ellipsis' ||
                (nameElement.clientWidth > 0 && nameElement.scrollWidth > nameElement.clientWidth + 1),
            },
      pageOverflowsX: root.scrollWidth > root.clientWidth || document.body.scrollWidth > document.body.clientWidth,
      innerWidth: window.innerWidth,
    };
  }, resultName);
}

// 文字元素或其祖先（到清單列為止、最多 5 層）有 dashed 框線（沿用 #14）
async function hasDashedBorder(text: Locator): Promise<boolean> {
  return text.evaluate((element) => {
    const sides = ['Top', 'Right', 'Bottom', 'Left'] as const;
    let current: Element | null = element;
    for (let depth = 0; depth < 5 && current !== null; depth++) {
      const style = getComputedStyle(current);
      const dashed = sides.some((side) => style[`border${side}Style`] === 'dashed' && parseFloat(style[`border${side}Width`]) > 0);
      if (dashed) return true;
      if (current.matches('li, [role="listitem"], ul, ol, [role="list"]')) break;
      current = current.parentElement;
    }
    return false;
  });
}

interface Point {
  x: number;
  y: number;
}

// 圓盤上各名稱的扇區文字中心（文字節點假設，沿用 #13）；每個名稱應剛好有一個，沒有扇區時為空陣列
async function sectorLabelPoints(page: Page, names: readonly string[]): Promise<Record<string, Point[]>> {
  return page.evaluate((wanted) => {
    const found: Record<string, { x: number; y: number }[]> = {};
    for (const name of wanted) found[name] = [];
    for (const element of Array.from(document.querySelectorAll('body *'))) {
      const own = Array.from(element.childNodes)
        .filter((node) => node.nodeType === Node.TEXT_NODE)
        .map((node) => node.textContent ?? '')
        .join('')
        .trim();
      if (!wanted.includes(own)) continue;
      // 清單列、對話框、分頁、按鈕、朗讀區域裡的同名文字不是扇區名稱
      if (element.closest('li, [role="listitem"], [role="dialog"], [role="tab"], [role="button"], button, [aria-live]')) continue;
      const style = getComputedStyle(element);
      if (style.visibility === 'hidden' || style.display === 'none') continue;
      if (parseFloat(style.fontSize) > 20) continue; // 結果卡的名稱（26／32px）不是扇區名稱
      const rect = element.getBoundingClientRect();
      if (rect.width < 8 || rect.height < 8) continue;
      found[own].push({ x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 });
    }
    return found;
  }, names);
}

// 各名稱的扇區中心線，自圓盤中心的 12 點方向起算的順時針角度（度，0–360）；圓盤中心取全部扇區名稱中心的重心
async function sectorAngles(page: Page, names: readonly string[]): Promise<Record<string, number>> {
  const points = await sectorLabelPoints(page, names);
  const single: Point[] = [];
  for (const name of names) {
    expect(points[name], `圓盤上應剛好有一個「${name}」的扇區名稱（可見、不在清單與結果卡內）`).toHaveLength(1);
    single.push(points[name][0]);
  }
  const center = {
    x: single.reduce((sum, p) => sum + p.x, 0) / single.length,
    y: single.reduce((sum, p) => sum + p.y, 0) / single.length,
  };
  const angles: Record<string, number> = {};
  names.forEach((name, i) => {
    const degrees = (Math.atan2(single[i].x - center.x, -(single[i].y - center.y)) * 180) / Math.PI;
    angles[name] = (degrees + 360) % 360;
  });
  return angles;
}

function circularDistance(a: number, b: number): number {
  const diff = Math.abs(a - b) % 360;
  return Math.min(diff, 360 - diff);
}

// 結果扇區的中心線對準 12 點方向的指針（容許 ±6°，涵蓋文字與像素取整的誤差）
async function expectResultSectorAtPointer(page: Page, names: readonly string[], resultName: string, where: string): Promise<void> {
  const angles = await sectorAngles(page, names);
  expect(
    circularDistance(angles[resultName], 0),
    `${where}：結果「${resultName}」的扇區中心應對準 12 點，實際 ${angles[resultName].toFixed(1)}°`,
  ).toBeLessThanOrEqual(6);
}

// ---------- 結果保留但不足 3 個 ----------

function normalizeSpaces(text: string): string {
  return text.replace(/\s+/g, ' ').trim();
}

function keptPopupOf(page: Page, label: Label, k: number): Locator {
  return page.getByRole('dialog', { name: `${label}只剩 ${k} 個餐點` });
}

// 結果保留彈窗（Q5 文案）：標題、內文（含結果名稱）、「稍後再說」「新增〇〇餐點」（預設焦點）。回傳彈窗（尚未關閉）。
async function expectKeptPopup(page: Page, label: Label, k: number, resultName: string): Promise<Locator> {
  const popup = keptPopupOf(page, label, k);
  await expect(popup, `應跳出「${label}只剩 ${k} 個餐點」`).toBeVisible();
  await expect(popup).toContainText(`結果「${resultName}」仍然保留，可以照常點它在 Google Maps 搜尋。要再轉一次，${label}至少需要 3 個餐點。`);
  await expect(popup.getByRole('button', { name: '稍後再說', exact: true })).toBeVisible();
  const add = popup.getByRole('button', { name: new RegExp(`^[＋+]?\\s*新增${label}餐點$`) });
  await expect(add).toBeVisible();
  await expect(add, '「新增〇〇餐點」是預設焦點').toBeFocused();
  return popup;
}

async function closeKeptPopup(popup: Locator): Promise<void> {
  await popup.getByRole('button', { name: '稍後再說', exact: true }).click();
  await expect(popup).toBeHidden();
}

interface KeptState {
  label: Label;
  // 目前時段的餐點數（0–2）
  k: number;
  // 保留下來的結果
  result: MealResult;
  // 目前時段還剩的餐點名稱（轉盤上不應再畫這些扇區）
  remaining: readonly string[];
}

// 結果保留但不足 3 個的畫面（第三種結果區外觀；彈窗必須已關閉）。回傳結果區量測。
async function expectKeptNotEnough(page: Page, state: KeptState, where: string): Promise<KeptMetrics> {
  const { label, k, result, remaining } = state;
  const need = 3 - k;
  await expectResult(page, result, where);

  // 「再轉一次」停用，原因「還差 N 個才能轉」；沒有「轉盤！」
  const respin = page.getByRole('button', { name: RESPIN, exact: true });
  await expect(respin, `${where}：「再轉一次」應停用`).toBeDisabled();
  await expect(respin).toHaveJSProperty('disabled', true);
  await expect(page.getByRole('button', { name: SPIN, exact: true })).toHaveCount(0);
  await expect(page.getByText(`還差 ${need} 個才能轉`, { exact: true }), `${where}：應顯示原因「還差 ${need} 個才能轉」`).toBeVisible();

  const metrics = await keptMetrics(page, result.name);
  expect(metrics, `${where}：應找得到結果區（Google Maps 點擊區與「再轉一次」）`).not.toBeNull();
  if (metrics === null) throw new Error('unreachable');
  expect(metrics.reasonText, `${where}：「再轉一次」的 aria-describedby 應指向「還差 ${need} 個才能轉」`).toBe(`還差 ${need} 個才能轉`);
  expect(metrics.reasonFontSize, `${where}：原因文字 14px`).toBe(14);
  const reason = metrics.reason;
  if (reason === null) throw new Error('unreachable');
  expect(reason.top, `${where}：原因文字應在按鈕下方`).toBeGreaterThanOrEqual(metrics.respin.bottom - 1);
  expect(reason.top - metrics.respin.bottom, `${where}：原因文字緊接在按鈕下方`).toBeLessThanOrEqual(8);
  expect(reason.left < metrics.respin.right && reason.right > metrics.respin.left, `${where}：原因文字與按鈕水平方向重疊`).toBe(true);
  expect(metrics.respinDashed, `${where}：停用的「再轉一次」是虛線框`).toBe(true);

  // 結果卡內「＋ 新增〇〇餐點」次要（白底）按鈕
  expect(metrics.add, `${where}：結果卡內應有「新增${label}餐點」按鈕`).not.toBeNull();
  expect(metrics.addBackground, `${where}：「新增${label}餐點」是次要（白底）按鈕`).toBe('rgb(255, 255, 255)');
  await expect(cardAddButton(page, label)).toBeVisible();

  // 轉盤區：停用的虛線圓寫「〇〇目前 K 個餐點／還差 N 個才能再轉」，不畫扇區
  const body = normalizeSpaces(await page.locator('body').innerText());
  expect(body, `${where}：轉盤區應寫「${label}目前 ${k} 個餐點」`).toContain(`${label}目前 ${k} 個餐點`);
  expect(body, `${where}：轉盤區應寫「還差 ${need} 個才能再轉」`).toContain(`還差 ${need} 個才能再轉`);
  const sectors = await sectorLabelPoints(page, remaining);
  for (const name of remaining) expect(sectors[name], `${where}：不足 3 個時轉盤不畫扇區「${name}」`).toHaveLength(0);

  // 清單：以虛線列標出「還需要第 j 個餐點」（j = K+1…3）；「本次結果」高亮還在
  for (let j = 1; j <= 3; j++) {
    const row = page.getByText(`還需要第 ${j} 個餐點`, { exact: true });
    if (j > k) {
      await expect(row, `${where}：應有「還需要第 ${j} 個餐點」`).toBeVisible();
      expect(await hasDashedBorder(row), `${where}：「還需要第 ${j} 個餐點」應是虛線列`).toBe(true);
    } else {
      await expect(row, `${where}：不應有「還需要第 ${j} 個餐點」`).toHaveCount(0);
    }
  }
  expect(await highlightedNames(page), `${where}：清單該列仍高亮「本次結果」`).toEqual([result.name]);

  // 按了停用的「再轉一次」不會開始轉，結果不變
  await respin.click({ force: true });
  await page.waitForTimeout(200);
  await expect(page.getByRole('button', { name: SPINNING, exact: true })).toHaveCount(0);
  expect(await readResult(page), `${where}：按停用的「再轉一次」後結果不變`).toEqual(result);
  return metrics;
}

// 準備「午餐剛好 3 個、有結果」並刪除另一個午餐餐點，讓午餐掉到 2 個（AC-7 的起點，AC-9、AC-10、AC-11 共用）。
// 回傳結果與剩下的餐點名稱；彈窗已用「稍後再說」關閉。
async function dropLunchToTwo(page: Page, names: readonly string[]): Promise<KeptState> {
  const result = await spinOnce(page);
  expect(names, '午餐的結果應是午餐的餐點').toContain(result.name);
  const other = pickOther(names, result.name);
  await deleteMeal(page, other);
  const popup = await expectKeptPopup(page, '午餐', 2, result.name);
  await closeKeptPopup(popup);
  return { label: '午餐', k: 2, result, remaining: names.filter((name) => name !== other) };
}

// =====================================================================================================================

test('各時段各自保留最後一次結果', async () => {
  test.setTimeout(150_000);
  const launched = await launchWithMeals({
    meals: [...only('午餐', LUNCH), ...only('晚餐', DINNER)],
    tab: '午餐',
  });
  let cleanupError: unknown;
  try {
    const { page } = launched;

    // 午餐連轉三次：留下的是「最後一次」的結果
    await expectIdle(page, '午餐尚未轉過');
    let lunch: MealResult = { label: '', name: '' };
    for (let i = 0; i < 3; i++) lunch = await spinOnce(page);
    expect(lunch.label).toBe('午餐');
    expect(LUNCH as readonly string[]).toContain(lunch.name);

    // 晚餐還沒轉過：看不到午餐的結果；再連轉三次
    await selectEnoughTab(page, '晚餐');
    await expectNoResult(page, '晚餐尚未轉過，不應看到午餐的結果');
    await expectIdle(page, '晚餐尚未轉過');
    let dinner: MealResult = { label: '', name: '' };
    for (let i = 0; i < 3; i++) dinner = await spinOnce(page);
    expect(dinner.label).toBe('晚餐');
    expect(DINNER as readonly string[]).toContain(dinner.name);

    // 沒有餐點的時段沒有結果
    await selectTab(page, '早餐');
    await expectNoResult(page, '早餐沒有餐點');
    await selectTab(page, '宵夜');
    await expectNoResult(page, '宵夜沒有餐點');

    // 來回切換：兩個時段各自保留自己的最後一次結果（結果卡、清單高亮都在）
    for (let round = 1; round <= 3; round++) {
      await selectEnoughTab(page, '午餐');
      await expectResult(page, lunch, `第 ${round} 次切回午餐`);
      expect(await highlightedNames(page), `第 ${round} 次切回午餐：清單高亮午餐的結果`).toEqual([lunch.name]);
      await expect(page.getByRole('button', { name: RESPIN, exact: true })).toBeEnabled();

      await selectEnoughTab(page, '晚餐');
      await expectResult(page, dinner, `第 ${round} 次切回晚餐`);
      expect(await highlightedNames(page), `第 ${round} 次切回晚餐：清單高亮晚餐的結果`).toEqual([dinner.name]);
      await expect(page.getByRole('button', { name: RESPIN, exact: true })).toBeEnabled();
    }
  } finally {
    cleanupError = await closeApp(launched);
  }
  if (cleanupError) throw cleanupError;
});

test('編輯或刪除結果餐點後清除結果', async () => {
  test.setTimeout(150_000);
  // 午餐 4 個：刪除結果餐點後仍有 3 個，不會跳不足彈窗
  const launched = await launchWithMeals({
    meals: only('午餐', [...LUNCH, '鍋貼']),
    tab: '午餐',
  });
  let cleanupError: unknown;
  try {
    const { page } = launched;

    // --- 編輯並儲存成功（只改名）→ 結果清除，回到尚未轉過 ---
    const edited = await spinOnce(page);
    expect(await highlightedNames(page)).toEqual([edited.name]);
    await renameMeal(page, edited.name, `${edited.name}改`);
    await expectNoResult(page, '編輯結果餐點並儲存成功後');
    await expectIdle(page, '編輯結果餐點並儲存成功後');
    expect(await rowNames(page)).toContain(`${edited.name}改`);
    expect(await badgeCount(page, '午餐')).toBe(4);

    // --- 確認刪除 → 結果清除，回到尚未轉過 ---
    const deleted = await spinOnce(page);
    await deleteMeal(page, deleted.name);
    await expectNoPopup(page, '午餐刪除後仍有 3 個，不應跳窗');
    await expectNoResult(page, '確認刪除結果餐點後');
    await expectIdle(page, '確認刪除結果餐點後');
    expect(await rowNames(page)).not.toContain(deleted.name);
    expect(await badgeCount(page, '午餐')).toBe(3);

    // 清除後可以再轉，而且轉出來的是剩下的餐點
    const again = await spinOnce(page);
    expect(again.name).not.toBe(deleted.name);
    await expectResult(page, again, '清除後重新轉');
  } finally {
    cleanupError = await closeApp(launched);
  }
  if (cleanupError) throw cleanupError;
});

test('重開 App 後結果全部消失', async () => {
  test.setTimeout(240_000);
  let current = await launchWithMeals({
    meals: [...only('早餐', BREAKFAST), ...only('午餐', LUNCH), ...only('晚餐', DINNER), ...only('宵夜', NIGHT)],
    tab: '午餐',
  });
  let cleanupError: unknown;
  try {
    // 各時段都轉出結果
    const results = {} as Record<Label, MealResult>;
    for (const label of LABELS) {
      await selectEnoughTab(current.page, label);
      results[label] = await spinOnce(current.page);
      expect(results[label].label).toBe(label);
    }
    for (const label of LABELS) {
      await selectEnoughTab(current.page, label);
      await expectResult(current.page, results[label], `重開前的${label}`);
    }

    // 結果不寫入磁碟：轉盤不改變餐點庫，資料夾內也沒有別的檔案記著結果
    const bytesBefore = readMealsBytes(current.userDataDir);
    expect(bytesBefore, '資料檔應已存在').not.toBeNull();
    await closeOnly(current);
    expect(readMealsBytes(current.userDataDir)?.equals(bytesBefore ?? Buffer.alloc(0)), '轉盤不應改變 hunger-meals.json').toBe(true);
    const names = LABELS.map((label) => results[label].name);
    expect(filesContaining(current.userDataDir, names), '結果只存在記憶體：除了餐點庫以外，沒有任何檔案含有結果名稱').toEqual([]);

    // 重新開啟（沿用同一個 userData）：餐點都在，所有時段都回到尚未轉過
    current = await launchWithMeals({ meals: [], userDataDir: current.userDataDir, tab: '午餐' });
    for (const label of LABELS) {
      await selectEnoughTab(current.page, label);
      await expectNoResult(current.page, `重開後的${label}`);
      await expectIdle(current.page, `重開後的${label}`);
      expect(await badgeCount(current.page, label), `重開後${label}的餐點仍在`).toBe(3);
    }
  } finally {
    cleanupError = await closeApp(current);
  }
  if (cleanupError) throw cleanupError;
});

test('只有儲存成功才清除取消與失敗不清除', async () => {
  test.setTimeout(240_000);
  const launched = await launchWithMeals({
    meals: only('午餐', [...LUNCH, '鍋貼']),
    tab: '午餐',
  });
  let cleanupError: unknown;
  try {
    const { page, userDataDir } = launched;
    const first = await spinOnce(page);

    // --- 開啟編輯後直接取消：結果保留 ---
    let dialog = await openEdit(page, first.name);
    await cancelButton(dialog).click();
    await expect(dialog).toBeHidden();
    await expectResult(page, first, '開啟編輯後直接取消');

    // --- 改了名稱與時段但按取消：結果保留，餐點沒有被改 ---
    dialog = await openEdit(page, first.name);
    await nameInput(dialog).fill(`${first.name}改`);
    await periodBox(dialog, '宵夜').check();
    await cancelButton(dialog).click();
    await expect(dialog).toBeHidden();
    await expectResult(page, first, '改了內容但取消');
    expect(await rowNames(page)).toContain(first.name);

    // --- 儲存失敗後取消：結果保留（失敗畫面開著時結果也還在） ---
    blockWrites(userDataDir);
    dialog = await openEdit(page, first.name);
    await periodBox(dialog, '宵夜').check();
    await saveEditButton(dialog).click();
    await expect(dialog.getByRole('alert'), '寫入失敗時表單頂部應出現錯誤框').toHaveCount(1);
    expect(await readResult(page), '儲存失敗畫面開著時結果仍在').toEqual(first);
    await cancelButton(dialog).click();
    await expect(dialog).toBeHidden();
    allowWrites(userDataDir);
    await expectResult(page, first, '儲存失敗後取消');
    expect(await rowNames(page)).toContain(first.name);

    // --- 只加勾時段（宵夜）並儲存成功：結果清除 ---
    await editAndSave(page, first.name, async (edit) => {
      await periodBox(edit, '宵夜').check();
    });
    await expectNoResult(page, '只加勾時段並儲存成功後');
    await expectIdle(page, '只加勾時段並儲存成功後');

    // --- 新增時輸入結果餐點的名稱 → 撞名流程，加勾早餐後按「儲存時段」成功：結果清除 ---
    const second = await spinOnce(page);
    const form = await openAdd(page);
    await nameInput(form).fill(second.name);
    const modify = modifyDialogOf(page);
    await expect(modify, '輸入既有餐點的名稱後應改為「修改既有餐點」').toBeVisible();
    await periodBox(modify, '早餐').check();
    const savePeriods = savePeriodsButton(modify);
    await expect(savePeriods).toBeEnabled();
    await savePeriods.click();
    await expect(modify).toBeHidden();
    await expectNoResult(page, '撞名流程儲存時段成功後');
    await expectIdle(page, '撞名流程儲存時段成功後');
  } finally {
    cleanupError = await closeApp(launched);
  }
  if (cleanupError) throw cleanupError;
});

test('同一餐點為多個時段結果時全部清除', async () => {
  test.setTimeout(300_000);
  // 「牛肉麵」同時勾午餐與晚餐；午餐、晚餐各 4 個（刪掉它後仍有 3 個）；早餐、宵夜各 3 個
  const launched = await launchWithMeals({
    meals: [
      { name: '牛肉麵', periods: ['午餐', '晚餐'] },
      ...only('午餐', ['滷肉飯', '排骨飯', '雞腿飯']),
      ...only('晚餐', DINNER),
      ...only('早餐', BREAKFAST),
      ...only('宵夜', NIGHT),
    ],
    tab: '午餐',
  });
  let cleanupError: unknown;
  try {
    const { page } = launched;

    // 午餐與晚餐的結果都是「牛肉麵」，早餐是「蛋餅」，宵夜轉出任一個
    const lunchBeef = await spinUntil(page, (r) => r.name === '牛肉麵', '「牛肉麵」');
    await selectEnoughTab(page, '晚餐');
    const dinnerBeef = await spinUntil(page, (r) => r.name === '牛肉麵', '「牛肉麵」');
    await selectEnoughTab(page, '早餐');
    const breakfast = await spinUntil(page, (r) => r.name === '蛋餅', '「蛋餅」');
    await selectEnoughTab(page, '宵夜');
    const night = await spinOnce(page);
    expect(lunchBeef.label).toBe('午餐');
    expect(dinnerBeef.label).toBe('晚餐');

    const expectUntouched = async (where: string): Promise<void> => {
      await selectEnoughTab(page, '早餐');
      await expectResult(page, breakfast, `${where}：早餐仍是「蛋餅」`);
      await selectEnoughTab(page, '宵夜');
      await expectResult(page, night, `${where}：宵夜的結果不受影響`);
    };

    // --- 編輯「牛肉麵」並儲存成功：午餐與晚餐的結果都清除 ---
    await selectEnoughTab(page, '午餐');
    await renameMeal(page, '牛肉麵', '牛肉湯麵');
    await expectNoResult(page, '編輯後的午餐');
    await expectIdle(page, '編輯後的午餐');
    await selectEnoughTab(page, '晚餐');
    await expectNoResult(page, '編輯後的晚餐');
    await expectIdle(page, '編輯後的晚餐');
    await expectUntouched('編輯後');

    // --- 再讓午餐與晚餐的結果都是「牛肉湯麵」，確認刪除：兩個時段都清除 ---
    await selectEnoughTab(page, '午餐');
    await spinUntil(page, (r) => r.name === '牛肉湯麵', '「牛肉湯麵」');
    await selectEnoughTab(page, '晚餐');
    await spinUntil(page, (r) => r.name === '牛肉湯麵', '「牛肉湯麵」');
    await selectEnoughTab(page, '午餐');
    await deleteMeal(page, '牛肉湯麵');
    await expectNoPopup(page, '午餐刪除後仍有 3 個，不應跳窗');
    await expectNoResult(page, '刪除後的午餐');
    await expectIdle(page, '刪除後的午餐');
    await selectEnoughTab(page, '晚餐');
    await expectNoResult(page, '刪除後的晚餐');
    await expectIdle(page, '刪除後的晚餐');
    await expectUntouched('刪除後');
  } finally {
    cleanupError = await closeApp(launched);
  }
  if (cleanupError) throw cleanupError;
});

test('變更其他餐點不影響結果', async () => {
  test.setTimeout(150_000);
  const names = [...LUNCH, '鍋貼'];
  const launched = await launchWithMeals({ meals: only('午餐', names), tab: '午餐' });
  let cleanupError: unknown;
  try {
    const { page } = launched;
    const result = await spinOnce(page);
    await expectNormalCard(page, '午餐', result, '剛轉完');
    const other = pickOther(names, result.name);

    // --- 編輯另一個餐點（午餐仍有 4 個）：結果與外觀不變，「再轉一次」可以按 ---
    await renameMeal(page, other, `${other}好`);
    await expectNoPopup(page, '編輯其他餐點後午餐仍有 4 個，不應跳窗');
    await expectNormalCard(page, '午餐', result, '編輯其他餐點後');

    // --- 刪除另一個餐點（午餐剩 3 個，仍足夠）：結果與外觀不變 ---
    await deleteMeal(page, `${other}好`);
    await expectNoPopup(page, '刪除其他餐點後午餐仍有 3 個，不應跳窗');
    expect(await badgeCount(page, '午餐')).toBe(3);
    await expectNormalCard(page, '午餐', result, '刪除其他餐點後');
    await selectEnoughTab(page, '晚餐');
    await selectEnoughTab(page, '午餐');
    await expectNormalCard(page, '午餐', result, '切到別的時段再切回後');
  } finally {
    cleanupError = await closeApp(launched);
  }
  if (cleanupError) throw cleanupError;
});

test('刪除其他餐點掉到不足時保留結果卡並停用再轉一次', async () => {
  test.setTimeout(150_000);
  const launched = await launchWithMeals({ meals: only('午餐', LUNCH), tab: '午餐' });
  let cleanupError: unknown;
  try {
    const { page } = launched;
    const result = await spinOnce(page);
    const other = pickOther(LUNCH, result.name);
    expect(await badgeCount(page, '午餐')).toBe(3);

    // 刪除另一個午餐餐點 → 午餐變成 2 個
    await deleteMeal(page, other);
    expect(await badgeCount(page, '午餐'), '午餐變成 2 個').toBe(2);

    // 跳出結果保留彈窗：標題「午餐只剩 2 個餐點」，內文提到結果仍然保留
    const popup = await expectKeptPopup(page, '午餐', 2, result.name);
    await closeKeptPopup(popup);

    // 結果卡繼續顯示；「再轉一次」停用並顯示「還差 1 個才能轉」；卡內有「新增午餐餐點」；轉盤區改為停用的圓
    await expectKeptNotEnough(
      page,
      { label: '午餐', k: 2, result, remaining: LUNCH.filter((name) => name !== other) },
      '刪除其他餐點掉到不足後',
    );
    const rows = await rowNames(page);
    expect(rows).toContain(result.name);
    expect(rows).not.toContain(other);
  } finally {
    cleanupError = await closeApp(launched);
  }
  if (cleanupError) throw cleanupError;
});

test('取消其他餐點勾選掉到不足後補滿即可再轉', async () => {
  test.setTimeout(180_000);
  // 三個午餐餐點都同時勾晚餐：取消其中一個的午餐勾選後，它仍留在晚餐（餐點至少要有一個時段）
  const launched = await launchWithMeals({
    meals: LUNCH.map((name) => ({ name, periods: ['午餐', '晚餐'] as const })),
    tab: '午餐',
  });
  let cleanupError: unknown;
  try {
    const { page } = launched;
    const result = await spinOnce(page);
    const other = pickOther(LUNCH, result.name);

    // --- 改成取消另一個餐點的午餐勾選並儲存 → 午餐剩 2 個，結果卡保留 ---
    await editAndSave(page, other, async (dialog) => {
      await periodBox(dialog, '午餐').uncheck();
      expect(await checkedPeriods(dialog)).toEqual(['晚餐']);
    });
    expect(await badgeCount(page, '午餐'), '午餐變成 2 個').toBe(2);
    const popup = await expectKeptPopup(page, '午餐', 2, result.name);
    await closeKeptPopup(popup);
    const remaining = LUNCH.filter((name) => name !== other);
    await expectKeptNotEnough(page, { label: '午餐', k: 2, result, remaining }, '取消其他餐點的午餐勾選後');

    // --- 再新增一個勾選午餐的餐點成功 → 「再轉一次」立刻可以按，結果仍是原本的，「新增午餐餐點」按鈕消失 ---
    await addMealHere(page, '雞腿飯', ['午餐']);
    await expectNoPopup(page, '補到 3 個後不應跳窗');
    expect(await badgeCount(page, '午餐'), '午餐補到 3 個').toBe(3);
    await expectNormalCard(page, '午餐', result, '補到 3 個後');

    // 補滿後真的可以再轉（結果是午餐目前的某個餐點）
    const next = await spinOnce(page);
    expect([...remaining, '雞腿飯']).toContain(next.name);
  } finally {
    cleanupError = await closeApp(launched);
  }
  if (cleanupError) throw cleanupError;
});

test('不足狀態下刪除結果本身會清除結果', async () => {
  test.setTimeout(150_000);
  const launched = await launchWithMeals({ meals: only('午餐', LUNCH), tab: '午餐' });
  let cleanupError: unknown;
  try {
    const { page } = launched;
    const state = await dropLunchToTwo(page, LUNCH);
    await expectKeptNotEnough(page, state, '不足狀態');

    // 刪除結果本身：結果清除，結果區回到不足提示「還差 2 個」
    await deleteMeal(page, state.result.name);
    // 午餐由 2 個變 1 個：Issue 沒定義是否再跳窗，寬鬆處理
    await dismissAnyPopup(page);
    expect(await badgeCount(page, '午餐'), '午餐只剩 1 個').toBe(1);
    await expectNoResult(page, '刪除結果本身後');
    await expect(page.getByText('至少需要 3 個餐點才能轉盤', { exact: true })).toBeVisible();
    await expect(page.getByText('還差 2 個', { exact: true })).toBeVisible();
    const spin = page.getByRole('button', { name: SPIN, exact: true });
    await expect(spin, '轉盤按鈕回到停用的「轉盤！」').toBeDisabled();
    await expect(page.getByText('還差 2 個才能轉', { exact: true })).toBeVisible();
    await expect(page.getByRole('button', { name: RESPIN, exact: true })).toHaveCount(0);
    await expect(page.getByText(PLACEHOLDER, { exact: true })).toHaveCount(0);
    await expect(cardAddButton(page, '午餐'), '不足提示卡上有「新增午餐餐點」').toBeVisible();
    await expect(page.getByText('還需要第 2 個餐點', { exact: true })).toBeVisible();
    await expect(page.getByText('還需要第 3 個餐點', { exact: true })).toBeVisible();
  } finally {
    cleanupError = await closeApp(launched);
  }
  if (cleanupError) throw cleanupError;
});

test('結果卡內的新增按鈕預勾該時段', async () => {
  test.setTimeout(150_000);
  const launched = await launchWithMeals({ meals: only('午餐', LUNCH), tab: '午餐' });
  let cleanupError: unknown;
  try {
    const { page } = launched;
    const state = await dropLunchToTwo(page, LUNCH);

    // 「＋ 新增午餐餐點」在結果卡內（結果區內），按下開啟新增表單且午餐已預先勾選
    const metrics = await keptMetrics(page, state.result.name);
    expect(metrics?.add, '結果卡內應有「新增午餐餐點」按鈕').not.toBeNull();
    await cardAddButton(page, '午餐').click();
    const dialog = addDialogOf(page);
    await expect(dialog, '應開啟新增表單').toBeVisible();
    expect(await checkedPeriods(dialog), '午餐已預先勾選，其他時段沒有').toEqual(['午餐']);
    await expect(nameInput(dialog)).toHaveValue('');

    // 取消後結果與不足狀態都沒有變
    await cancelButton(dialog).click();
    await expect(dialog).toBeHidden();
    await expectKeptNotEnough(page, state, '關閉新增表單後');
  } finally {
    cleanupError = await closeApp(launched);
  }
  if (cleanupError) throw cleanupError;
});

test('結果保留但不足時的精簡版結果區', async () => {
  test.setTimeout(150_000);
  // 內容寬 1024：舞台寬 612，結果區寬度 < 700 → 精簡版（設計稿 45）
  const launched = await launchWithMeals({ meals: only('午餐', LUNCH), size: CONTENT_1024, tab: '午餐' });
  let cleanupError: unknown;
  try {
    const { page } = launched;
    expect(await page.evaluate(() => window.innerWidth), '視窗內容寬應為 1024').toBe(1024);
    const state = await dropLunchToTwo(page, LUNCH);
    const metrics = await expectKeptNotEnough(page, state, '1024 寬的不足狀態');

    // 精簡版：結果區寬度 < 700、高 136；右欄（寬 150）：停用「再轉一次」44 高、原因、「新增午餐餐點」44 高
    expect(metrics.innerWidth).toBe(1024);
    expect(metrics.region.width, '結果區寬度 < 700 才是精簡版').toBeLessThan(700);
    expect(Math.abs(metrics.region.height - 136), `精簡版高 136，實際 ${metrics.region.height}`).toBeLessThanOrEqual(1);
    const add = metrics.add;
    const reason = metrics.reason;
    if (add === null || reason === null) throw new Error('unreachable');
    expect(Math.abs(metrics.respin.height - 44), `「再轉一次」高 44，實際 ${metrics.respin.height}`).toBeLessThanOrEqual(1);
    expect(Math.abs(add.height - 44), `「新增午餐餐點」高 44，實際 ${add.height}`).toBeLessThanOrEqual(1);
    expect(Math.abs(metrics.respin.width - 150), `右欄寬 150，「再轉一次」寬 ${metrics.respin.width}`).toBeLessThanOrEqual(2);
    expect(Math.abs(add.width - 150), `右欄寬 150，「新增午餐餐點」寬 ${add.width}`).toBeLessThanOrEqual(2);

    // 結果名稱、停用的「再轉一次」與原因、「新增午餐餐點」都完整可見：沒有被截斷、都在結果區內、也都在視窗內
    expect(metrics.name, '應找得到結果名稱元素').not.toBeNull();
    const name = metrics.name;
    if (name === null) throw new Error('unreachable');
    expect(name.truncated, '結果名稱不可被截斷').toBe(false);
    const inside = (rect: Rect, what: string): void => {
      expect(rect.width, `${what}應有寬度`).toBeGreaterThan(0);
      expect(rect.left, `${what}不超出結果區左緣`).toBeGreaterThanOrEqual(metrics.region.left - 1);
      expect(rect.right, `${what}不超出結果區右緣`).toBeLessThanOrEqual(metrics.region.right + 1);
      expect(rect.top, `${what}不超出結果區上緣`).toBeGreaterThanOrEqual(metrics.region.top - 1);
      expect(rect.bottom, `${what}不超出結果區下緣`).toBeLessThanOrEqual(metrics.region.bottom + 1);
      expect(rect.right, `${what}在視窗內`).toBeLessThanOrEqual(metrics.innerWidth + 1);
    };
    inside(name.rect, '結果名稱');
    inside(metrics.respin, '「再轉一次」');
    inside(reason, '原因文字');
    inside(add, '「新增午餐餐點」');
    // 左側的 Google Maps 點擊區與右欄不重疊
    expect(metrics.maps.right, 'Google Maps 點擊區在右欄左邊').toBeLessThanOrEqual(Math.min(metrics.respin.left, add.left) + 1);
    // 右欄由上而下：「再轉一次」、原因、「新增午餐餐點」
    expect(reason.top).toBeGreaterThanOrEqual(metrics.respin.bottom - 1);
    expect(add.top).toBeGreaterThanOrEqual(reason.bottom - 1);

    // 頁面沒有水平捲軸
    expect(metrics.pageOverflowsX, '頁面不應有水平捲軸').toBe(false);
  } finally {
    cleanupError = await closeApp(launched);
  }
  if (cleanupError) throw cleanupError;
});

// ---------- AC-12～AC-17（原「額外」測試，Q-05 已去掉前綴） ----------

test('取消勾選結果餐點的其他時段也清除結果', async () => {
  test.setTimeout(150_000);
  // 四個午餐餐點都同時勾晚餐：取消結果餐點的晚餐勾選後，午餐與晚餐仍各有 4、3 個
  const names = [...LUNCH, '鍋貼'];
  const launched = await launchWithMeals({
    meals: names.map((name) => ({ name, periods: ['午餐', '晚餐'] as const })),
    tab: '午餐',
  });
  let cleanupError: unknown;
  try {
    const { page } = launched;
    const result = await spinOnce(page);
    await editAndSave(page, result.name, async (dialog) => {
      await periodBox(dialog, '晚餐').uncheck();
      expect(await checkedPeriods(dialog)).toEqual(['午餐']);
    });
    await expectNoPopup(page, '午餐仍有 4 個，不應跳窗');
    await expectNoResult(page, '只取消勾選其他時段並儲存成功後');
    await expectIdle(page, '只取消勾選其他時段並儲存成功後');
    expect(await badgeCount(page, '午餐')).toBe(4);
    expect(await badgeCount(page, '晚餐')).toBe(3);
  } finally {
    cleanupError = await closeApp(launched);
  }
  if (cleanupError) throw cleanupError;
});

test('新增其他餐點不清除結果', async () => {
  test.setTimeout(150_000);
  const launched = await launchWithMeals({ meals: only('午餐', LUNCH), tab: '午餐' });
  let cleanupError: unknown;
  try {
    const { page } = launched;
    const result = await spinOnce(page);

    // 新增一個勾午餐的餐點：結果不變，午餐 4 個
    await addMealHere(page, '雞腿飯', ['午餐']);
    await expectNoPopup(page, '新增餐點後不應跳窗');
    expect(await badgeCount(page, '午餐')).toBe(4);
    await expectNormalCard(page, '午餐', result, '新增午餐餐點後');

    // 新增一個只勾宵夜的餐點：午餐的結果不變
    await addMealHere(page, '鹹酥雞', ['宵夜']);
    await dismissAnyPopup(page);
    await expectNormalCard(page, '午餐', result, '新增宵夜餐點後');
  } finally {
    cleanupError = await closeApp(launched);
  }
  if (cleanupError) throw cleanupError;
});

test('切回時段與刪除其他餐點後結果扇區仍對準指針', async () => {
  test.setTimeout(180_000);
  // 名稱等長（3 個字）：圓盤中心可由扇區名稱的重心求得（同 #13）
  const names = ['牛肉麵', '滷肉飯', '排骨飯', '鍋貼麵'];
  const launched = await launchWithMeals({
    meals: [...only('午餐', names), ...only('晚餐', DINNER)],
    tab: '午餐',
  });
  let cleanupError: unknown;
  try {
    const { page } = launched;
    const result = await spinOnce(page);
    await page.waitForTimeout(400);
    await expectResultSectorAtPointer(page, names, result.name, '轉完後');

    // 切到晚餐再切回：圓盤仍把結果扇區停在指針下
    await selectEnoughTab(page, '晚餐');
    await selectEnoughTab(page, '午餐');
    await expectResult(page, result, '切回午餐');
    await page.waitForTimeout(400);
    await expectResultSectorAtPointer(page, names, result.name, '切回午餐後');

    // 刪除另一個餐點讓扇區重新排列（午餐剩 3 個）：結果扇區仍在指針下
    const other = pickOther(names, result.name);
    await deleteMeal(page, other);
    await expectNoPopup(page, '午餐仍有 3 個，不應跳窗');
    await expectResult(page, result, '刪除其他餐點後');
    await page.waitForTimeout(400);
    await expectResultSectorAtPointer(
      page,
      names.filter((name) => name !== other),
      result.name,
      '刪除其他餐點後',
    );
  } finally {
    cleanupError = await closeApp(launched);
  }
  if (cleanupError) throw cleanupError;
});

test('結果保留但不足的時段第一次被切到時跳出結果保留彈窗', async () => {
  test.setTimeout(180_000);
  // 「牛肉麵」勾午餐與晚餐；午餐有 3 個、晚餐有 3 個。人在晚餐把「牛肉麵」的午餐勾選取消 → 午餐掉到 2 個，但目前時段（晚餐）仍足夠
  const launched = await launchWithMeals({
    meals: [
      { name: '牛肉麵', periods: ['午餐', '晚餐'] },
      ...only('午餐', ['滷肉飯', '排骨飯']),
      ...only('晚餐', ['水餃', '炒麵']),
    ],
    tab: '午餐',
  });
  let cleanupError: unknown;
  try {
    const { page } = launched;
    // 結果不能是「牛肉麵」（否則取消它的午餐勾選會清除結果）
    const result = await spinUntil(page, (r) => r.name !== '牛肉麵', '不是「牛肉麵」的餐點');

    await selectEnoughTab(page, '晚餐');
    await editAndSave(page, '牛肉麵', async (dialog) => {
      await periodBox(dialog, '午餐').uncheck();
      expect(await checkedPeriods(dialog)).toEqual(['晚餐']);
    });
    await expectNoPopup(page, '目前時段（晚餐）仍有 3 個，儲存後不應跳窗');
    expect(await badgeCount(page, '午餐')).toBe(2);

    // 這次開啟後第一次切到不足 3 個的午餐：跳出結果保留彈窗（規則 1，只換文案）
    await tabOf(page, '午餐').click();
    const popup = await expectKeptPopup(page, '午餐', 2, result.name);
    await closeKeptPopup(popup);
    await expectKeptNotEnough(
      page,
      { label: '午餐', k: 2, result, remaining: ['滷肉飯', '排骨飯'] },
      '第一次切到午餐後',
    );

    // 同一時段這次開啟只跳一次：再切走再切回不會再跳
    await selectEnoughTab(page, '晚餐');
    await tabOf(page, '午餐').click();
    await expect(page.getByText('午餐的餐點', { exact: true })).toBeVisible();
    await expectNoPopup(page, '午餐這次開啟已跳過窗，切回不應再跳');
    await expectKeptNotEnough(
      page,
      { label: '午餐', k: 2, result, remaining: ['滷肉飯', '排骨飯'] },
      '切回午餐後',
    );
  } finally {
    cleanupError = await closeApp(launched);
  }
  if (cleanupError) throw cleanupError;
});

test('刪除其他餐點寫入失敗時結果與外觀不變', async () => {
  test.setTimeout(150_000);
  const launched = await launchWithMeals({ meals: only('午餐', LUNCH), tab: '午餐' });
  let cleanupError: unknown;
  try {
    const { page, userDataDir } = launched;
    const result = await spinOnce(page);
    const other = pickOther(LUNCH, result.name);

    // 刪除其他餐點時寫入失敗：結果不變，也沒有掉到不足的任何提示
    blockWrites(userDataDir);
    const dialog = await openDelete(page, other);
    await confirmDeleteButton(dialog).click();
    await expect(dialog.getByRole('alert'), '寫入失敗時確認框內應出現錯誤框').toHaveCount(1);
    expect(await readResult(page), '刪除失敗畫面開著時結果仍在').toEqual(result);
    expect(await badgeCount(page, '午餐'), '刪除失敗時午餐仍是 3 個').toBe(3);
    await expect(page.locator('button').filter({ hasText: /再轉一次/ }), '「再轉一次」仍可按').toBeEnabled();
    await cancelButton(dialog).click();
    await expect(dialog).toBeHidden();
    allowWrites(userDataDir);

    await expectNoPopup(page, '刪除失敗不應跳出不足彈窗');
    expect(await rowNames(page)).toEqual([...LUNCH]);
    await expectNormalCard(page, '午餐', result, '刪除失敗並取消後');
  } finally {
    cleanupError = await closeApp(launched);
  }
  if (cleanupError) throw cleanupError;
});

test('結果保留彈窗以文字節點顯示結果名稱', async () => {
  test.setTimeout(150_000);
  // `<i>炸</i>` 剛好 8 個字（同 #17）：若被當成 HTML，彈窗內會出現 <i> 元素
  const hostile = '<i>炸</i>';
  const launched = await launchWithMeals({ meals: only('午餐', [hostile, '鍋貼', '滷肉飯']), tab: '午餐' });
  let cleanupError: unknown;
  try {
    const { page } = launched;
    const result = await spinUntil(page, (r) => r.name === hostile, `「${hostile}」`);
    await deleteMeal(page, '鍋貼');
    const popup = await expectKeptPopup(page, '午餐', 2, result.name);
    await expect(popup.locator('i'), '名稱裡的 HTML 不可變成元素').toHaveCount(0);
    await expect(popup).toContainText(`結果「${hostile}」仍然保留`);
    await closeKeptPopup(popup);
    expect(await readResult(page)).toEqual(result);
  } finally {
    cleanupError = await closeApp(launched);
  }
  if (cleanupError) throw cleanupError;
});

// =====================================================================================================================
// AC-18（契約批次 qa-sync，U-05；契約 §7.6、§7.8，2026-12-26）：結果保留彈窗關閉後的焦點
// =====================================================================================================================

// 午餐剛好 3 個，依建立順序為「牛肉麵」「鍋貼」「飯糰」
const FOCUS_LUNCH = ['牛肉麵', '鍋貼', '飯糰'] as const;

// 準備 AC-18 的起點：結果是「牛肉麵」，確認刪除「鍋貼」，跳出「午餐只剩 2 個餐點」（尚未關閉）。回傳彈窗。
async function deleteGyozaUnderBeefResult(page: Page): Promise<Locator> {
  const result = await spinUntil(page, (r) => r.name === '牛肉麵', '「牛肉麵」');
  await deleteMeal(page, '鍋貼');
  return expectKeptPopup(page, '午餐', 2, result.name);
}

test('結果保留彈窗關閉後焦點移到相鄰列或結果區的新增按鈕', async () => {
  test.setTimeout(420_000);

  // --- 以「稍後再說」、Esc、✕ 關閉：觸發的「刪除 鍋貼」已不存在 → 焦點在原位置的下一列「刪除 飯糰」 ---
  const closers: readonly { how: string; close: (page: Page, popup: Locator) => Promise<void> }[] = [
    {
      how: '「稍後再說」',
      close: async (_page, popup) => {
        await popup.getByRole('button', { name: '稍後再說', exact: true }).click();
      },
    },
    {
      how: 'Esc',
      close: async (page) => {
        await page.keyboard.press('Escape');
      },
    },
    {
      how: '✕',
      close: async (_page, popup) => {
        await popup.getByRole('button', { name: '關閉', exact: true }).click();
      },
    },
  ];
  for (const { how, close } of closers) {
    const launched = await launchWithMeals({ meals: only('午餐', FOCUS_LUNCH), tab: '午餐' });
    let cleanupError: unknown;
    try {
      const { page } = launched;
      const popup = await deleteGyozaUnderBeefResult(page);
      await close(page, popup);
      await expect(popup, `以${how}關閉彈窗`).toBeHidden();
      await expect(
        page.getByRole('button', { name: '刪除 飯糰', exact: true }),
        `以${how}關閉後，焦點應在原位置的下一列「刪除 飯糰」`,
      ).toBeFocused();
    } finally {
      cleanupError = await closeApp(launched);
    }
    if (cleanupError) throw cleanupError;
  }

  // --- 在彈窗按「新增午餐餐點」開啟新增表單後按「取消」：焦點在結果區（結果卡內）的「＋ 新增午餐餐點」 ---
  const viaForm = await launchWithMeals({ meals: only('午餐', FOCUS_LUNCH), tab: '午餐' });
  let formCleanupError: unknown;
  try {
    const { page } = viaForm;
    const popup = await deleteGyozaUnderBeefResult(page);
    await popup.getByRole('button', { name: /^[＋+]?\s*新增午餐餐點$/ }).click();
    const dialog = addDialogOf(page);
    await expect(dialog, '按彈窗的「新增午餐餐點」應開啟新增表單').toBeVisible();
    await expect(popup, '開啟新增表單後彈窗關閉').toBeHidden();
    await cancelButton(dialog).click();
    await expect(dialog).toBeHidden();
    await expect(cardAddButton(page, '午餐'), '表單取消後，焦點應在結果區的「＋ 新增午餐餐點」').toBeFocused();
  } finally {
    formCleanupError = await closeApp(viaForm);
  }
  if (formCleanupError) throw formCleanupError;
});

// =====================================================================================================================
// AC-19（契約 v3.4 §7.6，缺口 (b)，2026-12-26）：結果保留但不足時，補到第 3 個後焦點移到「再轉一次」
// =====================================================================================================================

// 在已開啟的新增表單新增第 3 個午餐餐點（雞腿飯），並確認：「新增午餐餐點」消失、焦點在可以按的「再轉一次」、結果仍是原本的
async function addThirdLunchAndExpectRespinFocused(page: Page, result: MealResult, how: string): Promise<void> {
  const dialog = addDialogOf(page);
  await expect(dialog, `${how}：應開啟新增表單`).toBeVisible();
  expect(await checkedPeriods(dialog), `${how}：表單只預勾「午餐」`).toEqual(['午餐']);
  await nameInput(dialog).fill('雞腿飯');
  const add = addButton(dialog);
  await expect(add).toBeEnabled();
  await add.click();
  await expect(dialog, `${how}：新增成功後表單關閉`).toBeHidden();

  await expect(cardAddButton(page, '午餐'), `${how}：補到 3 個後「新增午餐餐點」消失`).toHaveCount(0);
  const respin = page.getByRole('button', { name: RESPIN, exact: true });
  await expect(respin, `${how}：「再轉一次」可以按`).toBeEnabled();
  await expect(respin).toHaveJSProperty('disabled', false);
  await expect(respin, `${how}：焦點在「再轉一次」`).toBeFocused();
  await expectNoPopup(page, `${how}：補到第 3 個後不應跳窗`);
  // 結果不變，結果卡回到一般外觀
  await expectNormalCard(page, '午餐', result, how);
}

test('結果保留時補到第三個後焦點移到再轉一次', async () => {
  test.setTimeout(240_000);

  // --- 入口一：結果卡內的「＋ 新增午餐餐點」（午餐 2 個、結果保留、彈窗已關閉）---
  const viaCard = await launchWithMeals({ meals: only('午餐', LUNCH), tab: '午餐' });
  let cleanupError: unknown;
  try {
    const { page } = viaCard;
    const state = await dropLunchToTwo(page, LUNCH);
    await expectKeptNotEnough(page, state, '結果卡入口：補之前');
    await cardAddButton(page, '午餐').click();
    await addThirdLunchAndExpectRespinFocused(page, state.result, '結果卡入口');
  } finally {
    cleanupError = await closeApp(viaCard);
  }
  if (cleanupError) throw cleanupError;

  // --- 入口二：結果保留彈窗「午餐只剩 2 個餐點」的「新增午餐餐點」---
  const viaPopup = await launchWithMeals({ meals: only('午餐', LUNCH), tab: '午餐' });
  try {
    const { page } = viaPopup;
    const result = await spinOnce(page);
    expect(LUNCH, '午餐的結果應是午餐的餐點').toContain(result.name);
    await deleteMeal(page, pickOther(LUNCH, result.name));
    const popup = await expectKeptPopup(page, '午餐', 2, result.name);
    await popup.getByRole('button', { name: /^[＋+]?\s*新增午餐餐點$/ }).click();
    await addThirdLunchAndExpectRespinFocused(page, result, '彈窗入口');
  } finally {
    cleanupError = await closeApp(viaPopup);
  }
  if (cleanupError) throw cleanupError;
});
