// QA 驗收測試：Issue #18 AC-1 至 AC-14（十四條都是 integration，沒有單元測試），另加三個對應「規則或規格」「錯誤與邊界情境」的額外測試
// AC-20（2027-01-02，契約 v3.13 §7.7、§7.1.3，followups Q-47；#18 已合併後由 QA 另開分支補寫）：檔尾一個 integration 測試，
//  「帶我去看」關閉表單後焦點回到開啟這張表單的按鈕；清單標題「新增餐點」、結果區「新增午餐餐點」、不足彈窗「新增午餐餐點」三種開啟方式各自全新啟動一次。
//  第三種（開啟 App 時停在午餐而自動跳窗）的開啟時段依電腦時間（§7.2），所以以 mainScreen: false 啟動並讀當下彈窗：剛好是午餐就直接用；
//  不是午餐（四個時段都不足，開啟時一定有彈窗）就先「稍後再說」，再切到午餐分頁讓「午餐還不能轉盤」跳出（這次開啟第一次來到午餐）。
//  撞名後對話框標題變「修改既有餐點」，定位一律用 formDialog（兩種標題都算），不綁「新增餐點」（ops/lessons.md L-026 (b)）。
// AC-19（2026-12-26，契約 v3.4 §7.6，缺口 (a)）：檔尾追加一個 integration 測試，「稍後再說」、Esc、✕ 各跑一次（各自全新啟動）。
// AC-18（2026-12-26，契約批次 qa-sync，U-05）：撞名儲存造成午餐不足 → 彈窗按「新增午餐餐點」開新增表單 → 取消後焦點在結果區的「新增午餐餐點」。
// 依據：Issue #18「規則或規格」「錯誤與邊界情境」「驗收條件」「驗收測試」；
//       設計稿 docs/design/exports/17、18、19、32、33、34、48 與 docs/design/README.md §4.6、§8.3「對話框」、§8.8、§8.9。
//
// 啟動方式（契約 §9，followups Q-02）：所有測試只經由 launchWithMeals() 啟動並準備初始狀態；
//   launchWithMeals() 把依建立順序排列的 { name, periods }[] 當成種子（§9.3，建立順序＝建立時間順序＝清單順序），
//   交給共用模組 support/hunger-app.ts 的 launchApp(plan) 啟動（引導已完成、開啟時的不足彈窗與時段切換都由共用模組處理）。
//   本檔驗收的是撞名，餐點的前置狀態不再經畫面新增；撞名的操作本身（開表單、輸入、儲存時段）仍走畫面。
//   重開 App（驗證重開後資料仍在）走 reopenApp(userDataDir)：launchApp({ userDataDir, mainScreen: false }) 不重寫餐點庫（§9.2.1），再補 §9.4 的等待就緒步驟。
//   meals 是依建立順序排列的 { name, periods }[]（一個餐點可勾多個時段），與 #16、#17 的 launchWithMeals 同形。
//   selectTab() 內仍以 dismissNotEnoughPopup() 處理切換時段時的「〇〇還不能轉盤」彈窗。
//
// 假設（Issue 未明確定義，採最保守寫法；見 QA 回報的「契約缺口」）：
//  - 時段分頁沿用 #11（getByRole('tab')、面板標題「〇〇的餐點」）；新增餐點沿用 #12（dialog「新增餐點」、textbox「餐點名稱」、
//    時段 checkbox、button「＋ 新增」）；清單列＝role 為 listitem 的元素；列上的時段標籤＝列內只含時段名稱的文字元素；
//    「轉盤！」按鈕沿用 #13；不足彈窗與頁內提示沿用 #14（彈窗＝名稱含「〇〇還不能轉盤」的 dialog、按鈕「稍後再說」）。
//  - 同一個對話框在兩種狀態間切換：撞名時 dialog 的無障礙名稱（標題）由「新增餐點」變成「修改既有餐點」；主按鈕由「＋ 新增」變成
//    「✓ 儲存時段」（圖示不算名稱，容許名稱帶有符號）。名稱欄、時段 checkbox、「取消」「關閉」（✕）沿用 #12。
//  - 提示框＝對話框內的文字：標題、內文、輔助文字都以對話框內的可見文字斷言（不假設 role、不假設容器）。
//    「新加」標籤＝對話框內只含「新加」的文字元素；時段 checkbox 的無障礙名稱容許帶有「新加」（標籤在 label 內時會被算進名稱）。
//  - 「帶我去看」＝對話框內名稱為「帶我去看」的 button（→ 圖示不算名稱）；Issue：出現時取得焦點。
//  - 「儲存時段」按鈕旁原因＝按鈕 aria-describedby 所指元素的文字（Issue §4.10、設計 §8.9）。
//  - 輔助文字：一般撞名「把名稱改成不重複，就會回到「新增餐點」」；字面不同「名稱會維持「X」。把名稱改成不重複，就會回到「新增餐點」」
//    （以 Issue 與設計 README §8.8 為準；設計稿 48 的圖上寫「改成不重複的名稱」，與文字不一致，見回報）。
//  - 色彩：「新加」「你剛才輸入的」標籤底色為 color-secondary #0F766E（設計 §3.1，白字）；高亮列的背景或框線與其他列不同。
//  - 「帶我去看」後清單高亮的列＝含「你剛才輸入的」標籤的 listitem；清單捲動後該列完整落在視窗與可捲動祖先之內。
//    高亮維持到「使用者下一次操作清單或切換時段」為止（Issue 暫定值）；本檔只斷言「切換時段後消失」。
//  - 儲存時段的 preload API：`window.hunger.updateMealPeriods(id, periods)`（位置參數：餐點 id、時段 id 陣列；
//    時段 id 為 breakfast／lunch／dinner／latenight，沿用 #12）。方法名稱與參數形式 Issue 皆未定義，是缺口。
//    測試只斷言「資料檔不變」或「名稱不變」，不斷言拒絕的表現方式；並以同一個 API 送出合法請求作為對照組。
//    合法的餐點 id 由資料檔 hunger-meals.json 取得：JSON 內某個物件，其字串值含該餐點名稱，且有 `id` 欄位（JSON 結構 Issue 未定義，缺口）。
//  - 視窗尺寸：AC-14 以 `BrowserWindow.setSize(480, 600)` 設定含框架的外框（#10「測試工具契約」；官方文件：setSize 為外框、
//    setContentSize 為內容區）；其餘測試的內容區尺寸以 `setContentSize(1280, 800)` 設定。
//    窄版只檢查表單對話框：先在桌面寬度開啟表單再縮小視窗，因此不依賴 #27 的主畫面窄版版面。
//  - 「儲存前後目前時段都不足 3 個」的情況：Issue 規則「儲存前目前時段就已不足、儲存後仍不足時，不跳不足彈窗」
//    （#14 規則 2「因此變成不足」＝操作前 ≥ 3、操作後 < 3）。其餘「儲存」都安排在「目前時段儲存前後都足夠」或
//    「儲存讓它從足夠變成不足」的情境；「撞名儲存造成目前時段不足時跳窗」的結尾另以嚴格斷言驗證「前後都不足不跳窗」（followups Q-15）。
import * as fs from 'node:fs';
import * as path from 'node:path';
import { expect, test } from '@playwright/test';
import type { Locator, Page } from '@playwright/test';
import { LABELS, appFiles, applySize, closeApp, dismissAnyPopup, launchApp, skipOnboardingIfShown } from './support/hunger-app';
import type { Label, Launched, MealSeed } from './support/hunger-app';

const SPIN = '轉盤！';
const MEALS_FILE = 'hunger-meals.json';
const SAVE_PERIODS_API = 'updateMealPeriods';

// 設計 §3.1 的 color-secondary #0F766E，換算成瀏覽器 computed style 的格式
const SECONDARY_BG = 'rgb(15, 118, 110)';

const HELPER_GENERIC = '把名稱改成不重複，就會回到「新增餐點」';

// 停用原因文字（§8.9 優先序）
function g3Reason(label: Label): string {
  return `已在${label}清單中，沒有可儲存的變更`;
}
const ALL_REASONS: readonly string[] = [
  '名稱不可空白',
  '名稱最多 8 個字',
  '名稱太長',
  '餐點已存在',
  '至少勾選一個時段',
  '沒有可儲存的變更',
  ...LABELS.map((label) => g3Reason(label)),
];

interface Size {
  width: number;
  height: number;
}
const WIDE: Size = { width: 1280, height: 800 };

// 目前時段（午餐）本來就足夠的底：讓「儲存前後午餐都 ≥ 3 個」，避免碰到灰色地帶
const LUNCH_FILLER: readonly MealSeed[] = [
  { name: '排骨飯', periods: ['午餐'] },
  { name: '雞腿飯', periods: ['午餐'] },
  { name: '炒麵', periods: ['午餐'] },
];

// ---------- 啟動與準備初始狀態（唯一入口） ----------

interface LaunchPlan {
  // 依建立順序排列的餐點（建立時間順序＝清單順序）。重開 App 不走這裡，改用 reopenApp()
  meals: readonly MealSeed[];
  // 視窗內容區尺寸；預設 1280×800
  size?: Size;
  // 啟動完成後停在哪個時段；預設為第一個餐點的第一個時段（沒有餐點、也沒指定時不切換）
  tab?: Label;
}

// 啟動 App 並準備初始狀態：餐點以種子寫入，經共用 launchApp(plan) 啟動。
async function launchWithMeals(plan: LaunchPlan): Promise<Launched> {
  const size = plan.size ?? WIDE;
  return launchApp({
    meals: plan.meals,
    tab: plan.tab,
    size: { kind: 'content', width: size.width, height: size.height },
  });
}

// 只關閉 App，不刪目錄（需要重開的測試用）
async function closeOnly({ app }: Launched): Promise<void> {
  await app.close().catch(() => undefined);
}

// 重開 App：沿用既有 userData 目錄、不重寫餐點庫（契約 §9.2.1：meals 未給 ＝ 不寫 hunger-meals.json，
// 此時 launchApp 要求搭配 mainScreen: false，所以 launchApp 不會替我們等主畫面、關彈窗、切分頁）。
// 這裡自己補上等價步驟（對照 launchApp 的 §9.4，範例見 persistence.spec.ts 的 reopenApp）：
// 等四個分頁、調成預設內容區 1280×800、略過引導（若有）、關掉開啟時的不足彈窗（若有）。
// 不傳 meals 是重點：傳了會重寫種子、蓋掉 App 剛存的資料，就測不到「重開後資料還在」。
async function reopenApp(userDataDir: string): Promise<Launched> {
  const launched = await launchApp({ userDataDir, mainScreen: false });
  try {
    await expect(launched.page.getByRole('tab')).toHaveCount(4);
    await applySize(launched.app, launched.page, { kind: 'content', width: WIDE.width, height: WIDE.height });
    const skipped = await skipOnboardingIfShown(launched.page, 1500);
    await dismissAnyPopup(launched.page, skipped ? 300 : 600);
  } catch (error) {
    await closeOnly(launched);
    throw error;
  }
  return launched;
}

// ---------- #14 的不足彈窗 ----------

function popupOf(page: Page, label?: Label): Locator {
  return page.getByRole('dialog', { name: label === undefined ? /(早餐|午餐|晚餐|宵夜)還不能轉盤/ : `${label}還不能轉盤` });
}

// 若出現（切到或開啟時停在不足 3 個的時段）就按「稍後再說」；沒出現就直接回傳。
async function dismissNotEnoughPopup(page: Page): Promise<void> {
  const popup = popupOf(page);
  try {
    await popup.waitFor({ state: 'visible', timeout: 1000 });
  } catch {
    return;
  }
  await popup.getByRole('button', { name: '稍後再說', exact: true }).click();
  await expect(popup).toBeHidden();
}

// 彈窗若會出現，在畫面更新的同一時間就會出現；多等一下再確認沒有彈窗
async function expectNoPopup(page: Page, message: string): Promise<void> {
  await page.waitForTimeout(300);
  await expect(popupOf(page), message).toHaveCount(0);
}

// ---------- 分頁與表單（沿用 #11、#12 的假設） ----------

function tabOf(page: Page, label: Label): Locator {
  return page.getByRole('tab').filter({ hasText: label });
}

// 切到指定時段；若跳出不足彈窗就關掉（不論這次開啟是否跳過）
async function selectTab(page: Page, label: Label): Promise<void> {
  await tabOf(page, label).click();
  await dismissNotEnoughPopup(page);
  await expect(page.getByText(`${label}的餐點`, { exact: true })).toBeVisible();
}

// 新增表單與修改既有表單是同一個對話框，只有標題不同（見檔頭假設）
function formDialog(page: Page): Locator {
  return page.getByRole('dialog', { name: /^(新增餐點|修改既有餐點)$/ });
}

function nameInput(dialog: Locator): Locator {
  return dialog.getByRole('textbox', { name: '餐點名稱' });
}

// 時段 checkbox：名稱容許帶有「新加」（標籤在 label 內時會被算進無障礙名稱）
function periodBox(dialog: Locator, label: Label): Locator {
  return dialog.getByRole('checkbox', { name: new RegExp(`^${label}(\\s*新加)?$`) });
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

function saveButton(dialog: Locator): Locator {
  return dialog.getByRole('button', { name: /^[✓✔]?\s*儲存時段$/ });
}

function cancelButton(dialog: Locator): Locator {
  return dialog.getByRole('button', { name: '取消', exact: true });
}

function closeButton(dialog: Locator): Locator {
  return dialog.getByRole('button', { name: '關閉', exact: true });
}

function goSeeButton(dialog: Locator): Locator {
  return dialog.getByRole('button', { name: /^(→\s*)?帶我去看$/ });
}

// 在目前正在看的時段開啟新增表單（尚未輸入）
async function openAdd(page: Page): Promise<Locator> {
  await page.getByRole('button', { name: '新增餐點', exact: true }).click();
  const dialog = formDialog(page);
  await expect(dialog).toBeVisible();
  return dialog;
}

// ---------- 狀態斷言 ----------

// 「修改既有餐點」狀態：標題、主按鈕都換掉
async function expectModifyMode(page: Page): Promise<Locator> {
  await expect(page.getByRole('dialog', { name: '修改既有餐點' })).toBeVisible();
  await expect(page.getByRole('dialog', { name: '新增餐點' })).toHaveCount(0);
  const dialog = formDialog(page);
  await expect(saveButton(dialog)).toBeVisible();
  await expect(addButton(dialog)).toHaveCount(0);
  return dialog;
}

// 「新增餐點」狀態：沒有提示框、沒有「新加」、沒有撞名輔助文字
async function expectAddMode(page: Page): Promise<Locator> {
  await expect(page.getByRole('dialog', { name: '新增餐點' })).toBeVisible();
  await expect(page.getByRole('dialog', { name: '修改既有餐點' })).toHaveCount(0);
  const dialog = formDialog(page);
  await expect(addButton(dialog)).toBeVisible();
  await expect(saveButton(dialog)).toHaveCount(0);
  await expect(dialog.getByText(/已經在餐點庫裡|已有類似名稱|清單中，不需要再新增|不需要再新增/)).toHaveCount(0);
  await expect(dialog.getByText('新加', { exact: true })).toHaveCount(0);
  await expect(dialog.getByText(HELPER_GENERIC, { exact: true })).toHaveCount(0);
  await expect(goSeeButton(dialog)).toHaveCount(0);
  return dialog;
}

// 提示框標題（字面相同）：「X」已經在餐點庫裡，不會新增第二筆
function titleExists(name: string): string {
  return `「${name}」已經在餐點庫裡，不會新增第二筆`;
}

// 提示框標題（字面相同、已勾目前時段）：「X」已經在〇〇清單中
function titleInList(name: string, label: Label): string {
  return `「${name}」已經在${label}清單中`;
}

// 提示框標題（字面不同）：已有類似名稱：X（全形冒號）
function titleSimilar(name: string): string {
  return `已有類似名稱：${name}`;
}

function helperSimilar(name: string): string {
  return `名稱會維持「${name}」。${HELPER_GENERIC}`;
}

// 內文（字面相同、一般撞名）
function bodyAutoAdd(label: Label): string {
  return `下面是它目前的時段，已自動加勾「${label}」（標示「新加」）。按「儲存時段」才會儲存；按取消則維持原樣。`;
}

// 內文（字面相同、已勾目前時段）
const BODY_IN_LIST = '不需要再新增。可以按「帶我去看」回到清單找到它；或在下面調整它的其他時段。';

async function expectTitleOnly(dialog: Locator, title: string): Promise<void> {
  await expect(dialog.getByText(title, { exact: true }), `提示框標題「${title}」`).toBeVisible();
}

// 字面相同：沒有任何「已有類似名稱」文字；輔助文字是一般版本
async function expectLiteralSame(dialog: Locator): Promise<void> {
  await expect(dialog.getByText(/已有類似名稱/)).toHaveCount(0);
  await expect(dialog.getByText(HELPER_GENERIC, { exact: true })).toBeVisible();
  await expect(dialog.getByText(/名稱會維持/)).toHaveCount(0);
}

// 字面不同：標題「已有類似名稱：X」、輔助文字改成「名稱會維持「X」…」
async function expectSimilar(dialog: Locator, existing: string): Promise<void> {
  await expectTitleOnly(dialog, titleSimilar(existing));
  await expect(dialog.getByText(helperSimilar(existing), { exact: true })).toBeVisible();
  await expect(dialog.getByText(HELPER_GENERIC, { exact: true })).toHaveCount(0);
  // 提示框標題只有「已有類似名稱：X」，不另外出現字面相同的標題
  await expect(dialog.getByText(new RegExp(`^「${escapeRegExp(existing)}」已經在餐點庫裡，不會新增第二筆$`))).toHaveCount(0);
}

function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

// 「新加」標籤各自貼在哪一個時段旁（由標籤往上找到第一個含 checkbox 的祖先，取其文字扣掉「新加」）
async function newTagOwners(dialog: Locator): Promise<string[]> {
  return dialog.getByText('新加', { exact: true }).evaluateAll((tags) =>
    tags.map((tag) => {
      let cur: Element | null = tag;
      while (cur !== null && cur.querySelector('input[type="checkbox"], [role="checkbox"]') === null) cur = cur.parentElement;
      return (cur?.textContent ?? '').replace('新加', '').trim();
    }),
  );
}

// 「儲存時段」按鈕旁的原因：aria-describedby 所指元素的文字；沒有指向任何元素時回傳 null
async function reasonOf(button: Locator): Promise<string | null> {
  return button.evaluate((el) => {
    const ids = (el.getAttribute('aria-describedby') ?? '').split(/\s+/).filter((id) => id !== '');
    const texts = ids
      .map((id) => document.getElementById(id))
      .filter((target): target is HTMLElement => target !== null)
      .map((target) => (target.textContent ?? '').trim())
      .filter((text) => text !== '');
    return texts.length === 0 ? null : texts.join(' ');
  });
}

// 停用：帶 disabled 屬性（Issue §4.10；不接受只靠 aria-disabled），按鈕旁只顯示指定的一個原因
async function expectDisabledWithReason(dialog: Locator, reason: string): Promise<void> {
  const button = saveButton(dialog);
  await expect(button).toBeDisabled();
  await expect(button).toHaveJSProperty('disabled', true);
  await expect.poll(() => reasonOf(button), { message: `按鈕旁原因應為「${reason}」` }).toBe(reason);
  await expect(dialog.getByText(reason, { exact: true }).first()).toBeVisible();
  // 一次只顯示一個原因：其他原因文字不得同時出現在按鈕旁
  for (const other of ALL_REASONS) {
    if (other === reason) continue;
    await expect(dialog.getByText(other, { exact: true }), `停用原因為「${reason}」時不應同時出現「${other}」`).toHaveCount(0);
  }
}

// 可儲存：按鈕可按、沒有任何停用原因
async function expectEnabledWithoutReason(dialog: Locator, button: Locator = saveButton(dialog)): Promise<void> {
  await expect(button).toBeEnabled();
  await expect(button).toHaveJSProperty('disabled', false);
  for (const reason of ALL_REASONS) {
    await expect(dialog.getByText(reason, { exact: true }), `可儲存時不應出現「${reason}」`).toHaveCount(0);
  }
}

// ---------- 清單、計數與資料檔 ----------

function rowsOf(page: Page): Locator {
  return page.getByRole('listitem');
}

// 目前時段清單由上往下的餐點列文字（含時段標籤）
async function rowTexts(page: Page): Promise<string[]> {
  return rowsOf(page).evaluateAll((rows) => rows.map((row) => (row.textContent ?? '').trim()));
}

// 目前時段清單由上往下的餐點名稱（去掉列上的時段標籤文字）
async function rowNames(page: Page): Promise<string[]> {
  return (await rowTexts(page)).map((text) => text.replace(/(早餐|午餐|晚餐|宵夜)/g, ''));
}

// 一列上顯示的時段標籤集合（只含時段名稱的文字元素）
async function expectRowTags(row: Locator, tags: readonly Label[]): Promise<void> {
  for (const label of LABELS) {
    await expect(row.getByText(label, { exact: true }), `列上「${label}」標籤`).toHaveCount(tags.includes(label) ? 1 : 0);
  }
}

function rowNamed(page: Page, name: string): Locator {
  return rowsOf(page).filter({ has: page.getByText(name, { exact: true }) });
}

// 時段分頁上的計數徽章（分頁文字裡最後一組數字）
async function badgeCount(page: Page, label: Label): Promise<number | null> {
  return tabOf(page, label).evaluate((el) => {
    const matches = (el.textContent ?? '').match(/\d+/g);
    return matches === null ? null : Number(matches[matches.length - 1]);
  });
}

async function badgeCounts(page: Page): Promise<Record<Label, number | null>> {
  return {
    早餐: await badgeCount(page, '早餐'),
    午餐: await badgeCount(page, '午餐'),
    晚餐: await badgeCount(page, '晚餐'),
    宵夜: await badgeCount(page, '宵夜'),
  };
}

// 讀取資料檔（Issue 規定固定檔名 hunger-meals.json，位於 userData 根目錄）；不存在時回傳 null
function readMealsBytes(userDataDir: string): Buffer | null {
  const file = path.join(userDataDir, MEALS_FILE);
  return fs.existsSync(file) ? fs.readFileSync(file) : null;
}

function sameBytes(userDataDir: string, baseline: Buffer | null): boolean {
  return readMealsBytes(userDataDir)?.equals(baseline ?? Buffer.alloc(0)) ?? false;
}

function readMealsJson(userDataDir: string): unknown {
  const bytes = readMealsBytes(userDataDir);
  return bytes === null ? null : (JSON.parse(bytes.toString('utf8')) as unknown);
}

// 蒐集 JSON 內所有字串值（不假設 JSON 結構）
function collectStrings(value: unknown, out: string[] = []): string[] {
  if (typeof value === 'string') out.push(value);
  else if (Array.isArray(value)) for (const item of value) collectStrings(item, out);
  else if (value !== null && typeof value === 'object') for (const item of Object.values(value)) collectStrings(item, out);
  return out;
}

function countString(userDataDir: string, text: string): number {
  return collectStrings(readMealsJson(userDataDir)).filter((value) => value === text).length;
}

// 找出名稱為 name 的餐點記錄：JSON 內某個物件，字串值含 name 且有 id 欄位
function findMealRecord(json: unknown, name: string): Record<string, unknown> | undefined {
  const stack: unknown[] = [json];
  while (stack.length > 0) {
    const value = stack.pop();
    if (Array.isArray(value)) {
      stack.push(...(value as unknown[]));
    } else if (value !== null && typeof value === 'object') {
      const record = value as Record<string, unknown>;
      if ('id' in record && Object.values(record).includes(name)) return record;
      stack.push(...Object.values(record));
    }
  }
  return undefined;
}

function findMealId(json: unknown, name: string): unknown {
  return findMealRecord(json, name)?.id;
}

// 記錄中「不是時段」的欄位（id、名稱、建立時間等）；時段欄位名稱 Issue 未定義，以「值為陣列」或「欄位名稱含 period」排除
function nonPeriodFields(record: Record<string, unknown> | undefined): Record<string, unknown> {
  return Object.fromEntries(Object.entries(record ?? {}).filter(([key, value]) => !Array.isArray(value) && !/period/i.test(key)));
}

// 資料目錄中 App 的殘留（契約 §2.7.3、§2.7.4）：暫存檔殘留 ∪ 非預期的 hunger- 檔案，判定共用 support helper 的 appFiles()。
// Chromium 自己的項目（Cache、Local Storage、Preferences 等）不屬於 App 資料，不算殘留（§2.7.4）。
function strayTempEntries(userDataDir: string): string[] {
  const f = appFiles(userDataDir);
  return [...f.tempResidue, ...f.unexpected].sort();
}

function buttonNamed(page: Page, name: string): Locator {
  return page.getByRole('button', { name, exact: true });
}

// ---------- 直接呼叫 preload 暴露的「儲存時段」API（AC-13 與額外測試） ----------

interface ApiCall {
  available: boolean;
  outcome: 'threw' | 'returned' | 'unavailable';
}

async function callSavePeriods(page: Page, args: readonly unknown[]): Promise<ApiCall> {
  return page.evaluate(
    async ({ method, callArgs }) => {
      const api = (window as unknown as { hunger?: Record<string, unknown> }).hunger;
      const fn = api === undefined ? undefined : api[method];
      if (api === undefined || typeof fn !== 'function') return { available: false, outcome: 'unavailable' as const };
      try {
        await (fn as (...a: unknown[]) => unknown).apply(api, callArgs);
        return { available: true, outcome: 'returned' as const };
      } catch {
        return { available: true, outcome: 'threw' as const };
      }
    },
    { method: SAVE_PERIODS_API, callArgs: [...args] },
  );
}

// ---------- 清單捲動與高亮（AC-5） ----------

// 元素是否完整落在視窗與所有「會裁切的祖先」之內
async function isFullyInView(locator: Locator): Promise<boolean> {
  return locator.evaluate((el) => {
    const r = el.getBoundingClientRect();
    if (r.top < 0 || r.bottom > window.innerHeight || r.left < 0 || r.right > window.innerWidth) return false;
    for (let cur = el.parentElement; cur !== null; cur = cur.parentElement) {
      const style = getComputedStyle(cur);
      if (/(auto|scroll|hidden|clip)/.test(style.overflowY)) {
        const b = cur.getBoundingClientRect();
        if (r.top < b.top - 1 || r.bottom > b.bottom + 1) return false;
      }
    }
    return true;
  });
}

// 一列的外觀簽章：背景與框線（高亮列要和其他列不同）
async function rowLook(row: Locator): Promise<string> {
  return row.evaluate((el) => {
    const style = getComputedStyle(el);
    return [style.backgroundColor, style.borderTopColor, style.borderTopWidth, style.outlineStyle, style.boxShadow].join('|');
  });
}

async function backgroundOf(locator: Locator): Promise<string> {
  return locator.evaluate((el) => getComputedStyle(el).backgroundColor);
}

// ---------- 窄版（AC-14） ----------

// 對話框內不出現水平捲軸、內容不超出對話框（回傳有問題的元素描述；空陣列＝沒問題）。
// 只檢查對話框：主畫面的窄版版面屬 #27，不在本 Issue 範圍。
async function horizontalOverflow(dialog: Locator): Promise<string[]> {
  return dialog.evaluate((root) => {
    const problems: string[] = [];
    const dialogRect = root.getBoundingClientRect();
    for (const el of [root, ...Array.from(root.querySelectorAll('*'))]) {
      if (el.clientWidth > 0 && el.scrollWidth > el.clientWidth + 1) {
        problems.push(`${el.tagName.toLowerCase()} scrollWidth ${el.scrollWidth} > clientWidth ${el.clientWidth}`);
      }
      const r = el.getBoundingClientRect();
      if (r.width > 0 && r.height > 0 && (r.right > dialogRect.right + 1 || r.left < dialogRect.left - 1)) {
        problems.push(`${el.tagName.toLowerCase()} 超出對話框左右邊界（${Math.round(r.left)}–${Math.round(r.right)}）`);
      }
    }
    return problems;
  });
}

interface ScrollReport {
  found: boolean;
  scrollable: boolean;
  overflowY: string;
  containsPeriods: boolean;
  containsTitle: boolean;
  containsButtons: boolean;
  containsPrompt: boolean;
}

// 由提示框標題往上找到「對話框內第一個可垂直捲動的祖先」（overflow-y 為 auto／scroll），回報它包含哪些區塊
async function scrollReport(dialog: Locator, promptTitle: string): Promise<ScrollReport> {
  return dialog.evaluate((root, title) => {
    const all = Array.from(root.querySelectorAll('*'));
    const prompt = all.find((el) => el.children.length === 0 && (el.textContent ?? '').trim() === title);
    const empty = { found: false, scrollable: false, overflowY: '', containsPeriods: false, containsTitle: false, containsButtons: false, containsPrompt: false };
    if (prompt === undefined) return empty;
    let cur: Element | null = prompt.parentElement;
    while (cur !== null && cur !== root) {
      const overflowY = getComputedStyle(cur).overflowY;
      if (overflowY === 'auto' || overflowY === 'scroll') {
        const scroller: Element = cur;
        const boxes = Array.from(root.querySelectorAll('input[type="checkbox"], [role="checkbox"]'));
        const buttons = Array.from(root.querySelectorAll('button, [role="button"]')).filter((el) => {
          const text = (el.textContent ?? '').trim();
          return /(取消|儲存時段)$/.test(text);
        });
        const heading = all.find((el) => el.children.length === 0 && (el.textContent ?? '').trim() === '修改既有餐點');
        return {
          found: true,
          scrollable: scroller.scrollHeight > scroller.clientHeight + 1,
          overflowY,
          containsPeriods: boxes.length === 4 && boxes.every((box) => scroller.contains(box)),
          containsTitle: heading !== undefined && scroller.contains(heading),
          containsButtons: buttons.length > 0 && buttons.some((button) => scroller.contains(button)),
          containsPrompt: scroller.contains(prompt),
        };
      }
      cur = cur.parentElement;
    }
    return empty;
  }, promptTitle);
}

// 捲動該可捲動區塊到指定位置（'top' | 'bottom'），回傳是否真的有捲動容器
async function scrollContent(dialog: Locator, promptTitle: string, to: 'top' | 'bottom'): Promise<void> {
  await dialog.evaluate(
    (root, args) => {
      const prompt = Array.from(root.querySelectorAll('*')).find((el) => el.children.length === 0 && (el.textContent ?? '').trim() === args.title);
      let cur: Element | null = prompt === undefined ? null : prompt.parentElement;
      while (cur !== null && cur !== root) {
        const overflowY = getComputedStyle(cur).overflowY;
        if (overflowY === 'auto' || overflowY === 'scroll') {
          cur.scrollTop = args.to === 'top' ? 0 : cur.scrollHeight;
          return;
        }
        cur = cur.parentElement;
      }
    },
    { title: promptTitle, to },
  );
}

// =====================================================================================================================

test('撞名時改為修改既有並依字面是否相同顯示提示標題', async () => {
  test.setTimeout(120_000);
  const launched = await launchWithMeals({
    meals: [{ name: '牛肉麵', periods: ['晚餐'] }, { name: 'Subway', periods: ['晚餐'] }, ...LUNCH_FILLER],
    tab: '午餐',
  });
  let cleanupError: unknown;
  try {
    const { page, userDataDir } = launched;
    expect(await badgeCounts(page)).toEqual({ 早餐: 0, 午餐: 3, 晚餐: 2, 宵夜: 0 });
    const baseline = readMealsBytes(userDataDir);

    // --- 字面相同（前後空白不算字面差異）：「 牛肉麵 」 ---
    const dialog = await openAdd(page);
    await expectAddMode(page);
    await nameInput(dialog).fill(' 牛肉麵 ');
    await expectModifyMode(page);
    await expectTitleOnly(dialog, titleExists('牛肉麵'));
    await expect(dialog.getByText(bodyAutoAdd('午餐'), { exact: false })).toBeVisible();
    await expectLiteralSame(dialog);
    // 顯示既有的晚餐並已自動加勾午餐（標「新加」，顏色加文字）
    expect(await checkedPeriods(dialog)).toEqual(['午餐', '晚餐']);
    expect(await newTagOwners(dialog)).toEqual(['午餐']);
    expect(await backgroundOf(dialog.getByText('新加', { exact: true }))).toBe(SECONDARY_BG);
    await expectEnabledWithoutReason(dialog);
    // 餐點庫還是只有一筆、沒有新增第二筆
    expect(sameBytes(userDataDir, baseline)).toBe(true);

    // --- 按取消：既有那一筆維持只勾晚餐 ---
    await cancelButton(dialog).click();
    await expect(dialog).toBeHidden();
    expect(sameBytes(userDataDir, baseline), '取消後資料檔不得改變').toBe(true);
    await expect(rowNamed(page, '牛肉麵')).toHaveCount(0);
    expect(await badgeCounts(page)).toEqual({ 早餐: 0, 午餐: 3, 晚餐: 2, 宵夜: 0 });
    await selectTab(page, '晚餐');
    await expect(rowNamed(page, '牛肉麵')).toHaveCount(1);
    await expectRowTags(rowNamed(page, '牛肉麵'), ['晚餐']);
    await selectTab(page, '午餐');

    // --- 字面不同（只差大小寫）：「subway」 ---
    const again = await openAdd(page);
    await nameInput(again).fill('subway');
    await expectModifyMode(page);
    await expectSimilar(again, 'Subway');
    await expect(again.getByText(bodyAutoAdd('午餐').replace('。按「儲存時段」才會儲存；按取消則維持原樣。', ''), { exact: false })).toBeVisible();
    expect(await checkedPeriods(again)).toEqual(['午餐', '晚餐']);
    expect(await newTagOwners(again)).toEqual(['午餐']);
    await expectEnabledWithoutReason(again);

    // --- 按「儲存時段」：Subway 勾選午餐和晚餐，餐點庫仍只有一筆，名稱維持「Subway」 ---
    await saveButton(again).click();
    await expect(again).toBeHidden();
    await expect(rowsOf(page)).toHaveCount(4);
    await expectRowTags(rowNamed(page, 'Subway'), ['午餐', '晚餐']);
    await expect(rowsOf(page).getByText('subway', { exact: true })).toHaveCount(0);
    expect(await badgeCounts(page)).toEqual({ 早餐: 0, 午餐: 4, 晚餐: 2, 宵夜: 0 });
    await expect.poll(() => countString(userDataDir, 'Subway'), { message: '資料檔中只有一筆「Subway」' }).toBe(1);
    expect(countString(userDataDir, 'subway')).toBe(0);
    expect(countString(userDataDir, '牛肉麵')).toBe(1);
  } finally {
    cleanupError = await closeApp(launched);
  }
  if (cleanupError) throw cleanupError;
});

test('修改既有狀態可再加勾其他時段', async () => {
  test.setTimeout(120_000);
  const launched = await launchWithMeals({
    meals: [{ name: '牛肉麵', periods: ['晚餐'] }, ...LUNCH_FILLER],
    tab: '午餐',
  });
  let cleanupError: unknown;
  try {
    const { page, userDataDir } = launched;
    expect(await badgeCounts(page)).toEqual({ 早餐: 0, 午餐: 3, 晚餐: 1, 宵夜: 0 });

    // 「牛肉麵」原本只勾晚餐，已自動加勾午餐
    const dialog = await openAdd(page);
    await nameInput(dialog).fill('牛肉麵');
    await expectModifyMode(page);
    expect(await checkedPeriods(dialog)).toEqual(['午餐', '晚餐']);

    // --- AC-2：再加勾宵夜並按「儲存時段」 ---
    await periodBox(dialog, '宵夜').check();
    expect(await checkedPeriods(dialog)).toEqual(['午餐', '晚餐', '宵夜']);
    await expectEnabledWithoutReason(dialog);
    await saveButton(dialog).click();
    await expect(dialog).toBeHidden();
    // 午餐儲存前後都足夠：不應跳窗
    await expectNoPopup(page, '儲存後目前時段仍足夠，不應跳窗');

    // 「牛肉麵」勾選午餐、晚餐、宵夜，餐點庫仍只有一筆
    await expect(rowsOf(page)).toHaveCount(4);
    await expectRowTags(rowNamed(page, '牛肉麵'), ['午餐', '晚餐', '宵夜']);
    await expect(rowNamed(page, '牛肉麵')).toHaveCount(1);
    await selectTab(page, '晚餐');
    await expect(rowNamed(page, '牛肉麵')).toHaveCount(1);
    await expectRowTags(rowNamed(page, '牛肉麵'), ['午餐', '晚餐', '宵夜']);
    await selectTab(page, '宵夜');
    await expect(rowNamed(page, '牛肉麵')).toHaveCount(1);
    expect(await badgeCounts(page)).toEqual({ 早餐: 0, 午餐: 4, 晚餐: 1, 宵夜: 1 });
    expect(countString(userDataDir, '牛肉麵')).toBe(1);
  } finally {
    cleanupError = await closeApp(launched);
  }
  if (cleanupError) throw cleanupError;
});

test('改名不重複時回到新增並保留勾選', async () => {
  test.setTimeout(120_000);
  const launched = await launchWithMeals({
    meals: [{ name: '牛肉麵', periods: ['晚餐'] }, ...LUNCH_FILLER],
    tab: '午餐',
  });
  let cleanupError: unknown;
  try {
    const { page, userDataDir } = launched;
    const dialog = await openAdd(page);
    const input = nameInput(dialog);

    // --- AC-3：撞名後勾著午餐、晚餐、宵夜，把名稱改成「牛肉湯麵」 ---
    await input.fill('牛肉麵');
    await expectModifyMode(page);
    await periodBox(dialog, '宵夜').check();
    expect(await checkedPeriods(dialog)).toEqual(['午餐', '晚餐', '宵夜']);
    await input.fill('牛肉湯麵');
    // 立即回到「新增餐點」：提示框、「新加」標籤都移除，勾選維持三個時段
    await expectAddMode(page);
    expect(await checkedPeriods(dialog)).toEqual(['午餐', '晚餐', '宵夜']);
    await expectEnabledWithoutReason(dialog, addButton(dialog));

    // --- 不重設成只勾目前時段（C3）：自己調整過的勾選也照樣保留 ---
    await input.fill('牛肉麵');
    await expectModifyMode(page);
    await periodBox(dialog, '午餐').uncheck();
    expect(await checkedPeriods(dialog)).toEqual(['晚餐', '宵夜']);
    await input.fill('牛肉湯麵');
    await expectAddMode(page);
    expect(await checkedPeriods(dialog), '回到新增時保留畫面當下的勾選，不重設成只勾目前時段').toEqual(['晚餐', '宵夜']);

    // 還原成午餐、晚餐、宵夜，按「新增」
    await periodBox(dialog, '午餐').check();
    expect(await checkedPeriods(dialog)).toEqual(['午餐', '晚餐', '宵夜']);
    await addButton(dialog).click();
    await expect(dialog).toBeHidden();

    // 建立一筆勾選這三個時段的「牛肉湯麵」，既有的「牛肉麵」不變
    await expect(rowsOf(page)).toHaveCount(4);
    await expectRowTags(rowNamed(page, '牛肉湯麵'), ['午餐', '晚餐', '宵夜']);
    await expect(rowNamed(page, '牛肉麵')).toHaveCount(0);
    await selectTab(page, '晚餐');
    expect(await rowNames(page)).toEqual(['牛肉麵', '牛肉湯麵']);
    await expectRowTags(rowNamed(page, '牛肉麵'), ['晚餐']);
    expect(await badgeCounts(page)).toEqual({ 早餐: 0, 午餐: 4, 晚餐: 2, 宵夜: 1 });
    expect(countString(userDataDir, '牛肉麵')).toBe(1);
    expect(countString(userDataDir, '牛肉湯麵')).toBe(1);
  } finally {
    cleanupError = await closeApp(launched);
  }
  if (cleanupError) throw cleanupError;
});

test('已在目前時段時不自動加勾且確認停用直到有變更', async () => {
  test.setTimeout(120_000);
  const launched = await launchWithMeals({
    meals: [{ name: '滷肉飯', periods: ['午餐', '晚餐'] }, ...LUNCH_FILLER],
    tab: '午餐',
  });
  let cleanupError: unknown;
  try {
    const { page, userDataDir } = launched;
    const baseline = readMealsBytes(userDataDir);

    // --- AC-4：輸入「滷肉飯」，它已勾午餐與晚餐 ---
    const dialog = await openAdd(page);
    await nameInput(dialog).fill('滷肉飯');
    await expectModifyMode(page);
    await expectTitleOnly(dialog, titleInList('滷肉飯', '午餐'));
    await expect(dialog.getByText(BODY_IN_LIST, { exact: false })).toBeVisible();
    await expectLiteralSame(dialog);
    // 「帶我去看」取得焦點
    await expect(goSeeButton(dialog)).toBeVisible();
    await expect(goSeeButton(dialog)).toBeFocused();
    // 勾選是原本的午餐與晚餐，沒有「新加」
    expect(await checkedPeriods(dialog)).toEqual(['午餐', '晚餐']);
    expect(await newTagOwners(dialog)).toEqual([]);
    // 「儲存時段」一開始就停用，原因「已在午餐清單中，沒有可儲存的變更」；按 Enter 也送不出去
    await expectDisabledWithReason(dialog, g3Reason('午餐'));
    await nameInput(dialog).press('Enter');
    await expect(dialog).toBeVisible();
    expect(sameBytes(userDataDir, baseline)).toBe(true);

    // 完全沒改勾選：維持停用（再等一下確認沒有延遲才變成可按）
    await page.waitForTimeout(300);
    await expectDisabledWithReason(dialog, g3Reason('午餐'));

    // 加勾宵夜：可以按；改回去又停用（改了又改回）；再加勾回來
    await periodBox(dialog, '宵夜').check();
    await expectEnabledWithoutReason(dialog);
    await periodBox(dialog, '宵夜').uncheck();
    await expectDisabledWithReason(dialog, g3Reason('午餐'));
    await periodBox(dialog, '宵夜').check();
    await expectEnabledWithoutReason(dialog);

    // 按下後「滷肉飯」勾選午餐、晚餐、宵夜，餐點庫仍只有一筆
    await saveButton(dialog).click();
    await expect(dialog).toBeHidden();
    await expect(rowNamed(page, '滷肉飯')).toHaveCount(1);
    await expectRowTags(rowNamed(page, '滷肉飯'), ['午餐', '晚餐', '宵夜']);
    expect(await badgeCounts(page)).toEqual({ 早餐: 0, 午餐: 4, 晚餐: 1, 宵夜: 1 });
    expect(countString(userDataDir, '滷肉飯')).toBe(1);
  } finally {
    cleanupError = await closeApp(launched);
  }
  if (cleanupError) throw cleanupError;
});

test('帶我去看關閉表單並高亮該筆', async () => {
  test.setTimeout(180_000);
  // 「滷肉飯」最後建立：午餐清單有 12 個，它排在最後一列，桌面版清單捲動前看不到它
  const others = ['便當一', '便當二', '便當三', '便當四', '便當五', '便當六', '便當七', '便當八', '便當九', '便當十', '便當十一'];
  const launched = await launchWithMeals({
    meals: [...others.map((name): MealSeed => ({ name, periods: ['午餐'] })), { name: '滷肉飯', periods: ['午餐', '晚餐'] }],
    tab: '午餐',
  });
  let cleanupError: unknown;
  try {
    const { page, userDataDir } = launched;
    expect(await badgeCounts(page)).toEqual({ 早餐: 0, 午餐: 12, 晚餐: 1, 宵夜: 0 });
    const baseline = readMealsBytes(userDataDir);
    const row = rowNamed(page, '滷肉飯');
    await expect(row, '清單全數渲染（捲動後才看得到），滷肉飯在 DOM 中').toHaveCount(1);
    expect(await isFullyInView(row), '捲動前滷肉飯在清單可視範圍外').toBe(false);

    // --- AC-5：出現「已在午餐清單中」提示後按「帶我去看」 ---
    const dialog = await openAdd(page);
    await nameInput(dialog).fill('滷肉飯');
    await expectModifyMode(page);
    await expectTitleOnly(dialog, titleInList('滷肉飯', '午餐'));
    await expect(goSeeButton(dialog)).toBeFocused();
    await goSeeButton(dialog).click();

    // 表單關閉、沒有儲存任何變更
    await expect(dialog).toBeHidden();
    expect(sameBytes(userDataDir, baseline), '帶我去看不得儲存任何變更').toBe(true);
    expect(await badgeCounts(page)).toEqual({ 早餐: 0, 午餐: 12, 晚餐: 1, 宵夜: 0 });

    // 午餐清單捲到「滷肉飯」並標示「你剛才輸入的」
    await expect.poll(() => isFullyInView(row), { message: '清單應捲到滷肉飯', timeout: 5000 }).toBe(true);
    const tag = row.getByText('你剛才輸入的', { exact: true });
    await expect(tag).toHaveCount(1);
    await expect(tag).toBeVisible();
    await expect(page.getByText('你剛才輸入的', { exact: true })).toHaveCount(1);
    expect(await backgroundOf(tag), '「你剛才輸入的」為綠色標籤（color-secondary）').toBe(SECONDARY_BG);
    // 該列高亮：外觀與沒標示的列不同
    const other = rowNamed(page, '便當十一');
    expect(await rowLook(row)).not.toBe(await rowLook(other));
    await expectRowTags(row, ['午餐', '晚餐']);

    // 高亮維持到切換時段為止：切走再切回來就沒有了
    await selectTab(page, '晚餐');
    await selectTab(page, '午餐');
    await expect(page.getByText('你剛才輸入的', { exact: true })).toHaveCount(0);
  } finally {
    cleanupError = await closeApp(launched);
  }
  if (cleanupError) throw cleanupError;
});

test('撞名狀態可取消原有勾選且規則比照編輯', async () => {
  test.setTimeout(150_000);
  // 午餐剛好 3 個（牛肉麵、滷肉飯、鍋貼）；晚餐 4 個（滷肉飯、水餃、炒飯、牛排），我正在看晚餐
  const launched = await launchWithMeals({
    meals: [
      { name: '牛肉麵', periods: ['午餐'] },
      { name: '滷肉飯', periods: ['午餐', '晚餐'] },
      { name: '鍋貼', periods: ['午餐'] },
      { name: '水餃', periods: ['晚餐'] },
      { name: '炒飯', periods: ['晚餐'] },
      { name: '牛排', periods: ['晚餐'] },
    ],
    tab: '晚餐',
  });
  let cleanupError: unknown;
  try {
    const { page, userDataDir } = launched;
    expect(await badgeCounts(page)).toEqual({ 早餐: 0, 午餐: 3, 晚餐: 4, 宵夜: 0 });

    // --- AC-6：新增輸入「滷肉飯」（已勾午餐與晚餐，正在看晚餐） ---
    const dialog = await openAdd(page);
    await nameInput(dialog).fill('滷肉飯');
    await expectModifyMode(page);
    await expectTitleOnly(dialog, titleInList('滷肉飯', '晚餐'));
    expect(await checkedPeriods(dialog)).toEqual(['午餐', '晚餐']);
    await expectDisabledWithReason(dialog, g3Reason('晚餐'));

    // 四個時段都取消：「儲存時段」停用，原因「至少勾選一個時段」（優先序 5 在「已在〇〇清單中」之前）
    await periodBox(dialog, '午餐').uncheck();
    await periodBox(dialog, '晚餐').uncheck();
    expect(await checkedPeriods(dialog)).toEqual([]);
    await expectDisabledWithReason(dialog, '至少勾選一個時段');
    await nameInput(dialog).press('Enter');
    await expect(dialog).toBeVisible();

    // 取消午餐的勾選、保留晚餐：可以儲存
    await periodBox(dialog, '晚餐').check();
    expect(await checkedPeriods(dialog)).toEqual(['晚餐']);
    await expectEnabledWithoutReason(dialog);
    await saveButton(dialog).click();
    await expect(dialog).toBeHidden();
    // 目前時段（晚餐）前後都是 4 個：不應跳窗
    await expectNoPopup(page, '目前時段（晚餐）仍有 4 個，不應跳窗');

    // 「滷肉飯」只剩晚餐、餐點庫仍只有一筆；午餐變成 2 個、立即不能轉
    await expect(rowNamed(page, '滷肉飯')).toHaveCount(1);
    await expectRowTags(rowNamed(page, '滷肉飯'), ['晚餐']);
    expect(await badgeCounts(page)).toEqual({ 早餐: 0, 午餐: 2, 晚餐: 4, 宵夜: 0 });
    expect(countString(userDataDir, '滷肉飯')).toBe(1);

    // 切到午餐：出現不足提醒（彈窗是否跳取決於這次開啟是否已跳過，寬鬆處理；頁內提示常駐）
    await selectTab(page, '午餐');
    await expect(buttonNamed(page, SPIN)).toBeDisabled();
    await expect(page.getByText('至少需要 3 個餐點才能轉盤', { exact: true })).toBeVisible();
    await expect(page.getByText('還差 1 個才能轉', { exact: true })).toBeVisible();
    await expect(rowNamed(page, '滷肉飯')).toHaveCount(0);
    expect(await rowNames(page)).toEqual(['牛肉麵', '鍋貼']);
  } finally {
    cleanupError = await closeApp(launched);
  }
  if (cleanupError) throw cleanupError;
});

test('儲存時段不改寫既有名稱', async () => {
  test.setTimeout(150_000);
  let current: Launched | null = null;
  let cleanupError: unknown;
  try {
    // 「Subway」最先建立，儲存後仍應排在午餐清單的第一個（建立時間不變）
    const first = await launchWithMeals({
      meals: [{ name: 'Subway', periods: ['晚餐'] }, ...LUNCH_FILLER],
      tab: '午餐',
    });
    current = first;
    const { page, userDataDir } = first;
    const before = findMealRecord(readMealsJson(userDataDir), 'Subway');
    expect(before, '資料檔中應找得到「Subway」（JSON 內含該名稱且有 id 欄位的物件）').not.toBeUndefined();

    // --- AC-7：輸入「 subway 」進入修改既有狀態，按「儲存時段」 ---
    const dialog = await openAdd(page);
    await nameInput(dialog).fill(' subway ');
    await expectModifyMode(page);
    await expectSimilar(dialog, 'Subway');
    await saveButton(dialog).click();
    await expect(dialog).toBeHidden();

    // 畫面上仍是「Subway」，位置不變
    expect(await rowNames(page)).toEqual(['Subway', '排骨飯', '雞腿飯', '炒麵']);
    await expectRowTags(rowNamed(page, 'Subway'), ['午餐', '晚餐']);
    await expect(rowsOf(page).getByText(/subway/)).toHaveCount(0);

    // 資料檔中的名稱也是「Subway」，其他欄位（id、建立時間等）不變，只有時段變了
    await expect.poll(() => countString(userDataDir, 'Subway'), { message: '資料檔名稱應維持 Subway' }).toBe(1);
    const strings = collectStrings(readMealsJson(userDataDir));
    for (const bad of ['subway', ' subway ', 'SUBWAY']) expect(strings).not.toContain(bad);
    const after = findMealRecord(readMealsJson(userDataDir), 'Subway');
    expect(nonPeriodFields(after), '儲存時段只改時段，其他欄位（含名稱與建立時間）不變').toEqual(nonPeriodFields(before));
    expect(JSON.stringify(after)).not.toBe(JSON.stringify(before));

    // 重開後仍是「Subway」、午餐與晚餐都有
    await closeOnly(first);
    const second = await reopenApp(userDataDir);
    current = second;
    expect(await badgeCounts(second.page)).toEqual({ 早餐: 0, 午餐: 4, 晚餐: 1, 宵夜: 0 });
    await selectTab(second.page, '午餐');
    expect(await rowNames(second.page)).toEqual(['Subway', '排骨飯', '雞腿飯', '炒麵']);
    expect(countString(userDataDir, 'Subway')).toBe(1);
    expect(countString(userDataDir, 'subway')).toBe(0);
  } finally {
    cleanupError = current === null ? undefined : await closeApp(current);
  }
  if (cleanupError) throw cleanupError;
});

test('撞名儲存造成目前時段不足時跳窗', async () => {
  test.setTimeout(120_000);
  // 我正在看午餐且午餐剛好 3 個，其中「滷肉飯」勾午餐與晚餐
  const launched = await launchWithMeals({
    meals: [
      { name: '滷肉飯', periods: ['午餐', '晚餐'] },
      { name: '牛肉麵', periods: ['午餐'] },
      { name: '鍋貼', periods: ['午餐'] },
    ],
    tab: '午餐',
  });
  let cleanupError: unknown;
  try {
    const { page } = launched;
    expect(await badgeCounts(page)).toEqual({ 早餐: 0, 午餐: 3, 晚餐: 1, 宵夜: 0 });
    await expect(buttonNamed(page, SPIN)).toBeEnabled();

    // --- AC-8：新增輸入「滷肉飯」、取消午餐後按「儲存時段」 ---
    const dialog = await openAdd(page);
    await nameInput(dialog).fill('滷肉飯');
    await expectModifyMode(page);
    await periodBox(dialog, '午餐').uncheck();
    expect(await checkedPeriods(dialog)).toEqual(['晚餐']);
    await expectEnabledWithoutReason(dialog);
    await saveButton(dialog).click();
    await expect(dialog).toBeHidden();

    // 立即跳出「午餐還不能轉盤」彈窗（C2 比照編輯）
    const popup = popupOf(page, '午餐');
    await expect(popup).toBeVisible();
    await expect(buttonNamed(page, SPIN)).toBeDisabled();
    await popup.getByRole('button', { name: '稍後再說', exact: true }).click();
    await expect(popup).toBeHidden();
    expect(await rowNames(page)).toEqual(['牛肉麵', '鍋貼']);
    expect(await badgeCounts(page)).toEqual({ 早餐: 0, 午餐: 2, 晚餐: 1, 宵夜: 0 });

    // --- 儲存前目前時段就已不足（午餐 2 個）：「儲存時段」後數量不變或仍不足都不跳窗（Issue 規則、#14 規則 2；followups Q-15） ---
    // 數量不變：「鍋貼」留在午餐、再加勾晚餐
    const same = await openAdd(page);
    await nameInput(same).fill('鍋貼');
    await expectModifyMode(page);
    expect(await checkedPeriods(same)).toEqual(['午餐']);
    await periodBox(same, '晚餐').check();
    await expectEnabledWithoutReason(same);
    await saveButton(same).click();
    await expect(same).toBeHidden();
    await expectNoPopup(page, '午餐儲存前已不足，儲存後數量不變（2 個），不應跳窗');
    expect(await badgeCounts(page)).toEqual({ 早餐: 0, 午餐: 2, 晚餐: 2, 宵夜: 0 });

    // 仍不足：「牛肉麵」取消午餐、改勾晚餐（午餐 2 個變 1 個）
    const shrink = await openAdd(page);
    await nameInput(shrink).fill('牛肉麵');
    await expectModifyMode(page);
    expect(await checkedPeriods(shrink)).toEqual(['午餐']);
    await periodBox(shrink, '午餐').uncheck();
    await periodBox(shrink, '晚餐').check();
    await expectEnabledWithoutReason(shrink);
    await saveButton(shrink).click();
    await expect(shrink).toBeHidden();
    await expectNoPopup(page, '午餐儲存前已不足，儲存後仍不足（2 個變 1 個），不應再跳窗');
    expect(await badgeCounts(page)).toEqual({ 早餐: 0, 午餐: 1, 晚餐: 3, 宵夜: 0 });
    await expect(buttonNamed(page, SPIN)).toBeDisabled();
  } finally {
    cleanupError = await closeApp(launched);
  }
  if (cleanupError) throw cleanupError;
});

test('撞名狀態沒有任何變更時儲存時段停用', async () => {
  test.setTimeout(120_000);
  const launched = await launchWithMeals({
    meals: [{ name: '牛肉麵', periods: ['晚餐'] }, { name: 'Subway', periods: ['晚餐'] }, ...LUNCH_FILLER],
    tab: '午餐',
  });
  let cleanupError: unknown;
  try {
    const { page, userDataDir } = launched;
    const baseline = readMealsBytes(userDataDir);

    // --- AC-9：「牛肉麵」只勾晚餐，已自動加勾午餐 ---
    const dialog = await openAdd(page);
    await nameInput(dialog).fill('牛肉麵');
    await expectModifyMode(page);
    expect(await checkedPeriods(dialog)).toEqual(['午餐', '晚餐']);
    await expectEnabledWithoutReason(dialog);

    // 取消午餐：勾選與原本相同，「儲存時段」停用，原因「沒有可儲存的變更」（不是「已在〇〇清單中…」）
    await periodBox(dialog, '午餐').uncheck();
    expect(await checkedPeriods(dialog)).toEqual(['晚餐']);
    await expectDisabledWithReason(dialog, '沒有可儲存的變更');
    await nameInput(dialog).press('Enter');
    await expect(dialog).toBeVisible();
    // 「新加」標籤跟著自動加勾一起消失（沒有勾就沒有標籤）
    expect(await newTagOwners(dialog)).toEqual([]);

    // 再勾回午餐：可以按
    await periodBox(dialog, '午餐').check();
    await expectEnabledWithoutReason(dialog);
    expect(await newTagOwners(dialog)).toEqual(['午餐']);

    // 只比勾選時段、不比名稱：輸入與既有名稱只差大小寫與前後空白，勾選相同時一樣停用
    await nameInput(dialog).fill(' subway ');
    await expectModifyMode(page);
    await expectSimilar(dialog, 'Subway');
    expect(await checkedPeriods(dialog)).toEqual(['午餐', '晚餐']);
    await expectEnabledWithoutReason(dialog);
    await periodBox(dialog, '午餐').uncheck();
    await expectDisabledWithReason(dialog, '沒有可儲存的變更');
    expect(sameBytes(userDataDir, baseline), '一直沒有儲存，資料檔不得改變').toBe(true);

    await cancelButton(dialog).click();
    await expect(dialog).toBeHidden();
  } finally {
    cleanupError = await closeApp(launched);
  }
  if (cleanupError) throw cleanupError;
});

test('改成撞到另一筆時換成該筆的勾選', async () => {
  test.setTimeout(120_000);
  const launched = await launchWithMeals({
    meals: [
      { name: '牛肉麵', periods: ['晚餐'] },
      { name: '蛋餅', periods: ['早餐'] },
      { name: '滷肉飯', periods: ['午餐', '晚餐'] },
      ...LUNCH_FILLER,
    ],
    tab: '午餐',
  });
  let cleanupError: unknown;
  try {
    const { page } = launched;
    const dialog = await openAdd(page);
    const input = nameInput(dialog);

    // --- AC-10：先撞到只勾晚餐的「牛肉麵」 ---
    await input.fill('牛肉麵');
    await expectModifyMode(page);
    await expectTitleOnly(dialog, titleExists('牛肉麵'));
    expect(await checkedPeriods(dialog)).toEqual(['午餐', '晚餐']);
    // 使用者自己再勾一個宵夜：換成另一筆時，勾選整組換成那一筆原本的勾選
    await periodBox(dialog, '宵夜').check();
    expect(await checkedPeriods(dialog)).toEqual(['午餐', '晚餐', '宵夜']);

    // 直接改成只勾早餐的「蛋餅」：提示框、名稱換成「蛋餅」，勾選換成早餐並自動加勾午餐（新加）
    await input.fill('蛋餅');
    await expectModifyMode(page);
    await expectTitleOnly(dialog, titleExists('蛋餅'));
    await expect(dialog.getByText(titleExists('牛肉麵'), { exact: true })).toHaveCount(0);
    await expect(dialog.getByText(bodyAutoAdd('午餐'), { exact: false })).toBeVisible();
    expect(await checkedPeriods(dialog)).toEqual(['早餐', '午餐']);
    expect(await newTagOwners(dialog)).toEqual(['午餐']);
    await expectEnabledWithoutReason(dialog);

    // 再改成已勾午餐的「滷肉飯」：改為「已在午餐清單中」畫面，勾選為午餐與晚餐、「儲存時段」停用
    await input.fill('滷肉飯');
    await expectModifyMode(page);
    await expectTitleOnly(dialog, titleInList('滷肉飯', '午餐'));
    await expect(dialog.getByText(titleExists('蛋餅'), { exact: true })).toHaveCount(0);
    await expect(dialog.getByText(BODY_IN_LIST, { exact: false })).toBeVisible();
    await expect(goSeeButton(dialog)).toBeVisible();
    expect(await checkedPeriods(dialog)).toEqual(['午餐', '晚餐']);
    expect(await newTagOwners(dialog)).toEqual([]);
    await expectDisabledWithReason(dialog, g3Reason('午餐'));

    // 從「已在午餐清單中」改撞回未勾午餐的「牛肉麵」：恢復自動加勾與「新加」，儲存時段可按
    await input.fill('牛肉麵');
    await expectModifyMode(page);
    await expectTitleOnly(dialog, titleExists('牛肉麵'));
    await expect(goSeeButton(dialog)).toHaveCount(0);
    expect(await checkedPeriods(dialog)).toEqual(['午餐', '晚餐']);
    expect(await newTagOwners(dialog)).toEqual(['午餐']);
    await expectEnabledWithoutReason(dialog);

    await cancelButton(dialog).click();
    await expect(dialog).toBeHidden();
  } finally {
    cleanupError = await closeApp(launched);
  }
  if (cleanupError) throw cleanupError;
});

test('全形英文與全形數字符號進入撞名流程並提示類似名稱', async () => {
  test.setTimeout(120_000);
  const launched = await launchWithMeals({
    meals: [{ name: 'Subway', periods: ['晚餐'] }, { name: '7-11', periods: ['晚餐'] }, ...LUNCH_FILLER],
    tab: '午餐',
  });
  let cleanupError: unknown;
  try {
    const { page, userDataDir } = launched;
    const baseline = readMealsBytes(userDataDir);
    const dialog = await openAdd(page);
    const input = nameInput(dialog);

    // --- AC-11：全形英文（小寫、大寫）視為同名 ---
    for (const typed of ['ｓｕｂｗａｙ', 'ＳＵＢＷＡＹ']) {
      await input.fill(typed);
      await expectModifyMode(page);
      await expectSimilar(dialog, 'Subway');
      expect(await checkedPeriods(dialog), `輸入 ${typed}`).toEqual(['午餐', '晚餐']);
      expect(await newTagOwners(dialog)).toEqual(['午餐']);
      await expectEnabledWithoutReason(dialog);
    }

    // 全形數字與符號：「７－１１」＝「7-11」（也含只有一部分是全形的寫法）
    for (const typed of ['７－１１', '７-１１', '7－11']) {
      await input.fill(typed);
      await expectModifyMode(page);
      await expectSimilar(dialog, '7-11');
      expect(await checkedPeriods(dialog), `輸入 ${typed}`).toEqual(['午餐', '晚餐']);
      expect(await newTagOwners(dialog)).toEqual(['午餐']);
    }

    // 不會新增第二筆：取消後餐點庫沒有變、清單沒有變多
    await cancelButton(dialog).click();
    await expect(dialog).toBeHidden();
    expect(sameBytes(userDataDir, baseline)).toBe(true);
    expect(await badgeCounts(page)).toEqual({ 早餐: 0, 午餐: 3, 晚餐: 2, 宵夜: 0 });
    await selectTab(page, '晚餐');
    expect(await rowNames(page)).toEqual(['Subway', '7-11']);
  } finally {
    cleanupError = await closeApp(launched);
  }
  if (cleanupError) throw cleanupError;
});

test('只差大小寫且已在目前時段時不算變更', async () => {
  test.setTimeout(120_000);
  const launched = await launchWithMeals({
    meals: [{ name: 'Subway', periods: ['午餐', '晚餐'] }, ...LUNCH_FILLER],
    tab: '午餐',
  });
  let cleanupError: unknown;
  try {
    const { page, userDataDir } = launched;
    const baseline = readMealsBytes(userDataDir);

    // --- AC-12：輸入「subway」，「Subway」已勾午餐與晚餐 ---
    const dialog = await openAdd(page);
    await nameInput(dialog).fill('subway');
    await expectModifyMode(page);
    await expectSimilar(dialog, 'Subway');
    await expect(dialog.getByText('「Subway」已經在午餐清單中，不需要再新增。', { exact: false })).toBeVisible();
    await expect(goSeeButton(dialog)).toBeVisible();
    expect(await checkedPeriods(dialog)).toEqual(['午餐', '晚餐']);
    expect(await newTagOwners(dialog)).toEqual([]);

    // 「儲存時段」一開始就停用，原因「已在午餐清單中，沒有可儲存的變更」（大小寫不同不算變更）
    await expectDisabledWithReason(dialog, g3Reason('午餐'));
    await nameInput(dialog).press('Enter');
    await expect(dialog).toBeVisible();
    expect(sameBytes(userDataDir, baseline)).toBe(true);

    // 加勾宵夜並按「儲存時段」：「Subway」勾選午餐、晚餐、宵夜，名稱仍是「Subway」，餐點庫仍只有一筆
    await periodBox(dialog, '宵夜').check();
    await expectEnabledWithoutReason(dialog);
    await saveButton(dialog).click();
    await expect(dialog).toBeHidden();
    await expect(rowNamed(page, 'Subway')).toHaveCount(1);
    await expectRowTags(rowNamed(page, 'Subway'), ['午餐', '晚餐', '宵夜']);
    await expect(rowsOf(page).getByText('subway', { exact: true })).toHaveCount(0);
    expect(await badgeCounts(page)).toEqual({ 早餐: 0, 午餐: 4, 晚餐: 1, 宵夜: 1 });
    await expect.poll(() => countString(userDataDir, 'Subway'), { message: '資料檔只有一筆 Subway' }).toBe(1);
    expect(countString(userDataDir, 'subway')).toBe(0);
  } finally {
    cleanupError = await closeApp(launched);
  }
  if (cleanupError) throw cleanupError;
});

test('main 端儲存時段只更新時段不改名稱', async () => {
  test.setTimeout(150_000);
  let current: Launched | null = null;
  let cleanupError: unknown;
  try {
    const first = await launchWithMeals({
      meals: [
        { name: 'Subway', periods: ['午餐'] },
        { name: '漢堡王', periods: ['午餐'] },
        { name: '鍋貼', periods: ['晚餐'] },
      ],
      tab: '午餐',
    });
    current = first;
    const { page, userDataDir } = first;

    const baseline = readMealsBytes(userDataDir);
    expect(baseline, '新增後應已有資料檔').not.toBeNull();
    const json = readMealsJson(userDataDir);
    const subwayId = findMealId(json, 'Subway');
    expect(subwayId, '資料檔中應找得到「Subway」的 id（JSON 內含該名稱且有 id 欄位的物件）').not.toBeUndefined();
    const subwayBefore = findMealRecord(json, 'Subway');

    // 前提：preload 有暴露「儲存時段」API（名稱與簽章為 QA 假設，見契約缺口）；以不存在的 id 探測
    const missingId: unknown = typeof subwayId === 'number' ? 999_999 : 'no-such-meal-id';
    const probe = await callSavePeriods(page, [missingId, ['lunch']]);
    expect(probe.available, `window.hunger.${SAVE_PERIODS_API} 應存在（Issue §IPC：只收既有餐點 id 和時段陣列）`).toBe(true);
    expect(sameBytes(userDataDir, baseline), 'id 不存在：拒絕、資料檔不變').toBe(true);

    // --- AC-13：renderer 直接呼叫 preload API，夾帶名稱欄位 ---
    const sneaky = '偷改的名稱';
    const withName: { title: string; args: unknown[] }[] = [
      { title: '多帶第三個參數：名稱字串', args: [subwayId, ['lunch', 'dinner'], sneaky] },
      { title: '多帶第三個參數：含 name 欄位的物件', args: [subwayId, ['lunch', 'dinner'], { name: sneaky }] },
      { title: '單一物件參數：id、name、periods', args: [{ id: subwayId, name: sneaky, periods: ['lunch', 'dinner'] }] },
      { title: '時段陣列之後夾帶名稱', args: [subwayId, ['lunch', 'dinner'], sneaky, sneaky] },
    ];
    for (const item of withName) {
      const call = await callSavePeriods(page, item.args);
      expect(call.available, item.title).toBe(true);
      // 名稱一律不被更新（main 可以拒絕整個請求，也可以只套用時段；兩種都不得動到名稱）
      const strings = collectStrings(readMealsJson(userDataDir));
      expect(strings, `${item.title}：資料檔不得出現被夾帶的名稱`).not.toContain(sneaky);
      for (const name of ['Subway', '漢堡王', '鍋貼']) {
        expect(strings.filter((value) => value === name), `${item.title}：「${name}」名稱不變、仍只有一筆`).toHaveLength(1);
      }
      expect(strayTempEntries(userDataDir), `${item.title}：不得留下暫存檔`).toEqual([]);
    }

    // 不存在的 id 夾帶名稱：拒絕、資料檔不變（以「還沒有任何成功寫入」的基準比較）
    const afterWithName = readMealsBytes(userDataDir);
    for (const args of [
      [missingId, ['lunch'], '牛肉麵'],
      [{ id: missingId, name: '牛肉麵', periods: ['lunch'] }],
      ['', ['lunch']],
      [null, ['lunch']],
      [undefined, ['lunch']],
    ] as unknown[][]) {
      const call = await callSavePeriods(page, args);
      expect(call.available).toBe(true);
      expect(sameBytes(userDataDir, afterWithName), `id 不存在或不合規（${JSON.stringify(args)}）：資料檔不得改變`).toBe(true);
    }
    expect(strayTempEntries(userDataDir)).toEqual([]);

    // --- 對照組：同一個 API 送出合法請求會成功，只改時段（證明上面不是因為 API 壞掉或簽章猜錯） ---
    const ok = await callSavePeriods(page, [subwayId, ['lunch', 'latenight']]);
    expect(ok.outcome).toBe('returned');
    await expect
      .poll(() => JSON.stringify(findMealRecord(readMealsJson(userDataDir), 'Subway')) !== JSON.stringify(subwayBefore), {
        message: '合法請求應更新 Subway 的時段',
      })
      .toBe(true);
    expect(nonPeriodFields(findMealRecord(readMealsJson(userDataDir), 'Subway')), '只改時段，名稱與其他欄位不變').toEqual(
      nonPeriodFields(subwayBefore),
    );
    expect(strayTempEntries(userDataDir)).toEqual([]);

    // 重開後：Subway（午餐、宵夜）、漢堡王（午餐）、鍋貼（晚餐），名稱都沒被改
    await closeOnly(first);
    const second = await reopenApp(userDataDir);
    current = second;
    expect(await badgeCounts(second.page)).toEqual({ 早餐: 0, 午餐: 2, 晚餐: 1, 宵夜: 1 });
    const strings = collectStrings(readMealsJson(userDataDir));
    expect(strings).toEqual(expect.arrayContaining(['Subway', '漢堡王', '鍋貼']));
    expect(strings).not.toContain(sneaky);
  } finally {
    cleanupError = current === null ? undefined : await closeApp(current);
  }
  if (cleanupError) throw cleanupError;
});

test('窄版撞名表單在對話框內捲動', async () => {
  test.setTimeout(120_000);
  const launched = await launchWithMeals({
    meals: [{ name: 'Subway', periods: ['午餐', '晚餐'] }, ...LUNCH_FILLER],
    tab: '午餐',
  });
  let cleanupError: unknown;
  try {
    const { app, page } = launched;
    const TITLE = titleSimilar('Subway');

    // 先在桌面寬度開啟「已有類似名稱且已在目前時段」的表單
    const dialog = await openAdd(page);
    await nameInput(dialog).fill('subway');
    await expectModifyMode(page);
    await expectTitleOnly(dialog, TITLE);

    // --- AC-14：把視窗外框設為 480×600（BrowserWindow.setSize 指含標題列與框線的外框） ---
    const size = await app.evaluate(({ BrowserWindow }) => {
      const win = BrowserWindow.getAllWindows()[0];
      if (win.isMaximized()) win.unmaximize();
      win.setSize(480, 600);
      return win.getSize();
    });
    expect(size).toEqual([480, 600]);
    await expect.poll(() => page.evaluate(() => window.innerWidth), { message: '視窗縮小後 renderer 的寬度應小於 480' }).toBeLessThan(480);
    const innerWidth = await page.evaluate(() => window.innerWidth);
    const innerHeight = await page.evaluate(() => window.innerHeight);
    expect(innerHeight).toBeLessThan(600);

    // 表單不超出視窗：最大高 = 內容高 − 32、置中、不超出左右
    await expect(dialog).toBeVisible();
    const box = await dialog.evaluate((el) => {
      const r = el.getBoundingClientRect();
      return { x: r.x, y: r.y, width: r.width, height: r.height, right: r.right, bottom: r.bottom };
    });
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.right).toBeLessThanOrEqual(innerWidth);
    expect(box.y).toBeGreaterThanOrEqual(0);
    expect(box.bottom).toBeLessThanOrEqual(innerHeight);
    expect(box.height).toBeLessThanOrEqual(innerHeight - 32 + 1);
    // 頁面（對話框範圍內）只出現垂直捲軸：沒有水平捲軸、內容不超出左右邊界
    expect(await horizontalOverflow(dialog)).toEqual([]);

    // 提示框與時段在對話框內垂直捲動：有一個 overflow-y 為 auto／scroll 的區塊，內容比它高，
    // 它包含提示框與四個時段，但不包含標題與「取消」「✓ 儲存時段」
    const report = await scrollReport(dialog, TITLE);
    expect(report.found, '提示框外面應有可垂直捲動的區塊（overflow-y: auto 或 scroll）').toBe(true);
    expect(report.containsPrompt).toBe(true);
    expect(report.containsPeriods, '時段選項在可捲動區塊內').toBe(true);
    expect(report.containsTitle, '標題固定、不在可捲動區塊內').toBe(false);
    expect(report.containsButtons, '「取消」「儲存時段」固定、不在可捲動區塊內').toBe(false);
    expect(report.scrollable, '設計稿 48：這個狀態在 480×600 的內容比對話框高，需要在框內捲動').toBe(true);

    // 標題與按鈕列固定可見：捲到最下面、再捲回最上面，位置都不變
    const submit = saveButton(dialog);
    const cancel = cancelButton(dialog);
    const heading = dialog.getByText('修改既有餐點', { exact: true });
    const fixedBoxes = async (): Promise<{ cancel: unknown; submit: unknown; heading: unknown }> => ({
      cancel: await cancel.boundingBox(),
      submit: await submit.boundingBox(),
      heading: await heading.boundingBox(),
    });
    await scrollContent(dialog, TITLE, 'top');
    const atTop = await fixedBoxes();
    for (const item of [cancel, submit, heading]) {
      await expect(item).toBeVisible();
      const b = await item.boundingBox();
      expect(b).not.toBeNull();
      expect((b?.y ?? 0) + (b?.height ?? 0)).toBeLessThanOrEqual(innerHeight);
      expect(b?.y ?? -1).toBeGreaterThanOrEqual(0);
      expect((b?.x ?? 0) + (b?.width ?? 0)).toBeLessThanOrEqual(innerWidth);
    }
    await scrollContent(dialog, TITLE, 'bottom');
    expect(await fixedBoxes(), '捲到最下面時標題與按鈕列位置不變').toEqual(atTop);
    // 捲到最下面後四個時段都按得到；捲回最上面後提示框與「帶我去看」按得到
    for (const label of LABELS) {
      await periodBox(dialog, label).scrollIntoViewIfNeeded();
      await periodBox(dialog, label).click({ trial: true });
    }
    await scrollContent(dialog, TITLE, 'top');
    await expect(dialog.getByText(TITLE, { exact: true })).toBeVisible();
    await goSeeButton(dialog).click({ trial: true });
    await expect(dialog.getByText(g3Reason('午餐'), { exact: true }).first()).toBeVisible();
    expect(await fixedBoxes()).toEqual(atTop);

    // 實際操作：窄版下加勾宵夜後可以按「儲存時段」
    await periodBox(dialog, '宵夜').scrollIntoViewIfNeeded();
    await periodBox(dialog, '宵夜').check();
    await expectEnabledWithoutReason(dialog);
    await submit.click();
    await expect(dialog).toBeHidden();
    await expect(rowNamed(page, 'Subway').first()).toBeAttached();
    expect(await badgeCounts(page)).toEqual({ 早餐: 0, 午餐: 4, 晚餐: 1, 宵夜: 1 });
  } finally {
    cleanupError = await closeApp(launched);
  }
  if (cleanupError) throw cleanupError;
});

// =====================================================================================================================
// 額外測試：對應 Issue「規則或規格」「錯誤與邊界情境」，但沒有列在「驗收測試」欄位；測試名稱由 QA 命名。

// 「取消、✕、Esc：X 維持原樣」（規則或規格「兩種狀態共通」；PRD Q7、Q20）
test('撞名狀態按取消關閉與 Esc 離開後既有餐點維持原樣', async () => {
  test.setTimeout(120_000);
  const launched = await launchWithMeals({
    meals: [{ name: '牛肉麵', periods: ['晚餐'] }, ...LUNCH_FILLER],
    tab: '午餐',
  });
  let cleanupError: unknown;
  try {
    const { page, userDataDir } = launched;
    const baseline = readMealsBytes(userDataDir);

    const leavers: { title: string; leave: (dialog: Locator) => Promise<void> }[] = [
      { title: '取消', leave: async (dialog) => cancelButton(dialog).click() },
      { title: '✕（關閉）', leave: async (dialog) => closeButton(dialog).click() },
      { title: 'Esc', leave: async () => page.keyboard.press('Escape') },
    ];
    for (const item of leavers) {
      const dialog = await openAdd(page);
      await nameInput(dialog).fill(' 牛肉麵 ');
      await expectModifyMode(page);
      await periodBox(dialog, '宵夜').check(); // 有未儲存的變更
      expect(await checkedPeriods(dialog)).toEqual(['午餐', '晚餐', '宵夜']);
      await item.leave(dialog);
      await expect(dialog, item.title).toBeHidden();
      expect(sameBytes(userDataDir, baseline), `${item.title}：資料檔不得改變`).toBe(true);
      await expect(rowNamed(page, '牛肉麵')).toHaveCount(0);
      expect(await badgeCounts(page)).toEqual({ 早餐: 0, 午餐: 3, 晚餐: 1, 宵夜: 0 });
    }

    // 再開一次：是乾淨的新增表單（名稱空白、只預勾目前時段），沒有殘留上一次的撞名狀態
    const fresh = await openAdd(page);
    await expectAddMode(page);
    await expect(nameInput(fresh)).toHaveValue('');
    expect(await checkedPeriods(fresh)).toEqual(['午餐']);
    await page.keyboard.press('Escape');
    await expect(fresh).toBeHidden();

    // 既有那一筆仍只勾晚餐
    await selectTab(page, '晚餐');
    await expectRowTags(rowNamed(page, '牛肉麵'), ['晚餐']);
  } finally {
    cleanupError = await closeApp(launched);
  }
  if (cleanupError) throw cleanupError;
});

// 「提示中的 X 一律以文字節點顯示；「已有類似名稱：X」不可用含 HTML 的文案模板」（SEC-D #9、SEC-E #5）
test('撞名提示以文字節點顯示既有名稱', async () => {
  test.setTimeout(120_000);
  const html = '<i>炸</i>'; // 剛好 8 個字
  const launched = await launchWithMeals({
    meals: [{ name: html, periods: ['晚餐'] }, ...LUNCH_FILLER],
    tab: '午餐',
  });
  let cleanupError: unknown;
  try {
    const { page } = launched;
    const dialog = await openAdd(page);
    const input = nameInput(dialog);

    // 字面不同（大小寫）：標題以文字顯示既有名稱，沒有產生 <i> 元素
    await input.fill('<I>炸</I>');
    await expectModifyMode(page);
    const similar = dialog.getByText(titleSimilar(html), { exact: true });
    await expect(similar).toBeVisible();
    expect(await similar.evaluate((el) => el.textContent)).toBe(titleSimilar(html));
    expect(await similar.evaluate((el) => el.querySelectorAll('*').length), '標題內不得有子元素（名稱是文字節點）').toBe(0);
    await expect(dialog.locator('i')).toHaveCount(0);

    // 字面相同：「X」已經在餐點庫裡…同樣以文字顯示
    await input.fill(html);
    await expectModifyMode(page);
    const same = dialog.getByText(titleExists(html), { exact: true });
    await expect(same).toBeVisible();
    expect(await same.evaluate((el) => el.querySelectorAll('*').length)).toBe(0);
    await expect(dialog.locator('i')).toHaveCount(0);
    // 內文與輔助文字也沒有被解析成 HTML
    expect(await dialog.evaluate((root) => root.querySelectorAll('i, b, u, script').length)).toBe(0);
  } finally {
    cleanupError = await closeApp(launched);
  }
  if (cleanupError) throw cleanupError;
});

// 「繞過 renderer」列的另一半：id 存在但時段不合規（SEC-C #6：時段為四個固定值且至少一個）
test('main 端拒絕不合規的儲存時段請求', async () => {
  test.setTimeout(150_000);
  let current: Launched | null = null;
  let cleanupError: unknown;
  try {
    const first = await launchWithMeals({
      meals: [
        { name: 'Subway', periods: ['午餐'] },
        { name: '漢堡王', periods: ['午餐'] },
        { name: '鍋貼', periods: ['晚餐'] },
      ],
      tab: '午餐',
    });
    current = first;
    const { page, userDataDir } = first;

    const baseline = readMealsBytes(userDataDir);
    expect(baseline).not.toBeNull();
    const json = readMealsJson(userDataDir);
    const subwayId = findMealId(json, 'Subway');
    const dumplingId = findMealId(json, '鍋貼');
    expect(subwayId).not.toBeUndefined();
    expect(dumplingId).not.toBeUndefined();
    const missingId: unknown = typeof subwayId === 'number' ? 999_999 : 'no-such-meal-id';

    const probe = await callSavePeriods(page, [missingId, ['lunch']]);
    expect(probe.available, `window.hunger.${SAVE_PERIODS_API} 應存在（Issue §IPC：只收既有餐點 id 和時段陣列）`).toBe(true);
    expect(sameBytes(userDataDir, baseline)).toBe(true);

    const invalid: { title: string; args: unknown[] }[] = [
      { title: '空時段陣列', args: [subwayId, []] },
      { title: '未知時段值', args: [subwayId, ['brunch']] },
      { title: '已知與未知時段混合', args: [subwayId, ['lunch', 'brunch']] },
      { title: '時段不是陣列', args: [subwayId, 'lunch'] },
      { title: '時段為 null', args: [subwayId, null] },
      { title: '時段為 undefined', args: [subwayId, undefined] },
      { title: '時段陣列含非字串', args: [subwayId, [1, 2]] },
      { title: 'id 不存在', args: [missingId, ['lunch']] },
      { title: 'id 為空字串', args: ['', ['lunch']] },
      { title: 'id 為既有 id 加字尾', args: [`${String(subwayId)}-x`, ['lunch']] },
      { title: 'id 為 null', args: [null, ['lunch']] },
      { title: 'id 為物件', args: [{ id: subwayId }, ['lunch']] },
      { title: 'id 為陣列', args: [[subwayId], ['lunch']] },
    ];
    for (const item of invalid) {
      const call = await callSavePeriods(page, item.args);
      expect(call.available, item.title).toBe(true);
      expect(sameBytes(userDataDir, baseline), `${item.title}：資料檔不得改變`).toBe(true);
      expect(strayTempEntries(userDataDir), `${item.title}：不得留下暫存檔`).toEqual([]);
    }

    // 畫面上的餐點庫也沒有變（重新載入以取得 main 的真實狀態）
    await page.reload();
    await page.waitForLoadState('load');
    await expect(page.getByRole('tab')).toHaveCount(4);
    await dismissNotEnoughPopup(page);
    expect(await badgeCounts(page)).toEqual({ 早餐: 0, 午餐: 2, 晚餐: 1, 宵夜: 0 });

    // --- 對照組：合法請求會成功 ---
    const ok = await callSavePeriods(page, [dumplingId, ['dinner', 'latenight']]);
    expect(ok.outcome).toBe('returned');
    await expect
      .poll(() => sameBytes(userDataDir, baseline), { message: '合法請求應寫入資料檔' })
      .toBe(false);
    expect(strayTempEntries(userDataDir)).toEqual([]);

    // 重開後：鍋貼（晚餐、宵夜）、Subway 與漢堡王（午餐）沒被動到
    await closeOnly(first);
    const second = await reopenApp(userDataDir);
    current = second;
    expect(await badgeCounts(second.page)).toEqual({ 早餐: 0, 午餐: 2, 晚餐: 1, 宵夜: 1 });
    expect(collectStrings(readMealsJson(userDataDir))).toEqual(expect.arrayContaining(['Subway', '漢堡王', '鍋貼']));
  } finally {
    cleanupError = current === null ? undefined : await closeApp(current);
  }
  if (cleanupError) throw cleanupError;
});

// =====================================================================================================================
// AC-18（契約批次 qa-sync，U-05；契約 §7.6，2026-12-26）：撞名儲存造成不足 → 從彈窗的「新增午餐餐點」開啟新增表單，取消後焦點在結果區的「新增午餐餐點」
// =====================================================================================================================

// 結果區的「（＋）新增午餐餐點」按鈕（契約 §7.5：名稱「新增〇〇餐點」，容許前置「＋」）；彈窗關閉後畫面上只剩這一顆
function resultAddButton(page: Page, label: Label): Locator {
  return page.getByRole('button', { name: new RegExp(`^[＋+]?\\s*新增${label}餐點$`) });
}

test('撞名儲存造成不足時從彈窗開啟的新增表單關閉後焦點在結果區的新增按鈕', async () => {
  test.setTimeout(120_000);
  // 同 AC-8 的起始狀態：我正在看午餐且午餐剛好 3 個，其中「滷肉飯」勾午餐與晚餐
  const launched = await launchWithMeals({
    meals: [
      { name: '滷肉飯', periods: ['午餐', '晚餐'] },
      { name: '牛肉麵', periods: ['午餐'] },
      { name: '鍋貼', periods: ['午餐'] },
    ],
    tab: '午餐',
  });
  let cleanupError: unknown;
  try {
    const { page } = launched;
    expect(await badgeCounts(page), '起始狀態午餐 3 個').toEqual({ 早餐: 0, 午餐: 3, 晚餐: 1, 宵夜: 0 });

    // AC-8 的操作：新增輸入「滷肉飯」、取消午餐後按「儲存時段」→ 跳出「午餐還不能轉盤」彈窗
    const dialog = await openAdd(page);
    await nameInput(dialog).fill('滷肉飯');
    await expectModifyMode(page);
    await periodBox(dialog, '午餐').uncheck();
    expect(await checkedPeriods(dialog)).toEqual(['晚餐']);
    await expectEnabledWithoutReason(dialog);
    await saveButton(dialog).click();
    await expect(dialog).toBeHidden();
    const popup = popupOf(page, '午餐');
    await expect(popup, '撞名儲存造成午餐不足應跳窗').toBeVisible();

    // 按彈窗的「新增午餐餐點」：彈窗關閉、新增表單開啟
    await popup.getByRole('button', { name: /^[＋+]?\s*新增午餐餐點$/ }).click();
    await expect(popup, '按「新增午餐餐點」後彈窗關閉').toBeHidden();
    await expect(page.getByRole('dialog', { name: '新增餐點' }), '應開啟新增表單').toBeVisible();
    const form = formDialog(page);
    await cancelButton(form).click();
    await expect(form, '按「取消」後表單關閉').toBeHidden();

    // 表單取消後焦點在結果區的「新增午餐餐點」（不是清單標題的「新增餐點」）
    await expect(resultAddButton(page, '午餐'), '表單取消後焦點應在結果區的「新增午餐餐點」').toBeFocused();
    await expect(listAddButton(page), '焦點不在清單標題的「新增餐點」').not.toBeFocused();

    // 取消沒有新增任何餐點：午餐仍是 2 個，不會再跳窗
    expect(await badgeCounts(page)).toEqual({ 早餐: 0, 午餐: 2, 晚餐: 1, 宵夜: 0 });
    await expectNoPopup(page, '表單取消後不應再跳不足彈窗');
  } finally {
    cleanupError = await closeApp(launched);
  }
  if (cleanupError) throw cleanupError;
});

// =====================================================================================================================
// AC-19（契約 v3.4 §7.6，缺口 (a)，2026-12-26）：撞名流程儲存造成不足 → 關閉彈窗後焦點回到清單標題的「新增餐點」
// =====================================================================================================================

// 清單標題上的「新增餐點」按鈕（契約 §7.3：名稱為「新增餐點」；用 exact 與結果區、彈窗的「新增午餐餐點」區分，
// 與本檔 openAdd() 的定位方式相同。契約沒有明寫這顆按鈕是否在 `meal-list-panel` 內，所以不限定在面板內）
function listAddButton(page: Page): Locator {
  return page.getByRole('button', { name: '新增餐點', exact: true });
}

test('撞名儲存造成不足時關閉彈窗後焦點回到清單的新增餐點', async () => {
  test.setTimeout(240_000);
  // 「稍後再說」、Esc、✕ 各一次；每一次都從同樣的起始狀態全新啟動（午餐補回 3 個需要重來）
  for (const closer of ['稍後再說', 'Esc', '✕'] as const) {
    // 午餐剛好 3 個，其中「滷肉飯」勾午餐與晚餐，我正在看午餐
    const launched = await launchWithMeals({
      meals: [
        { name: '滷肉飯', periods: ['午餐', '晚餐'] },
        { name: '牛肉麵', periods: ['午餐'] },
        { name: '鍋貼', periods: ['午餐'] },
      ],
      tab: '午餐',
    });
    let cleanupError: unknown;
    try {
      const { page } = launched;
      expect(await badgeCounts(page), `${closer}：起始狀態午餐 3 個`).toEqual({ 早餐: 0, 午餐: 3, 晚餐: 1, 宵夜: 0 });
      await expect(buttonNamed(page, SPIN)).toBeEnabled();

      // 按清單標題「新增餐點」、輸入「滷肉飯」進入撞名流程、取消午餐的勾選後按「儲存時段」
      await listAddButton(page).click();
      const dialog = formDialog(page);
      await expect(dialog).toBeVisible();
      await nameInput(dialog).fill('滷肉飯');
      await expectModifyMode(page);
      await periodBox(dialog, '午餐').uncheck();
      expect(await checkedPeriods(dialog)).toEqual(['晚餐']);
      await expectEnabledWithoutReason(dialog);
      await saveButton(dialog).click();
      await expect(dialog).toBeHidden();

      // 立即跳出「午餐還不能轉盤」彈窗
      const popup = popupOf(page, '午餐');
      await expect(popup, `${closer}：撞名儲存造成午餐不足應跳窗`).toBeVisible();

      // 關閉彈窗
      if (closer === '稍後再說') {
        await popup.getByRole('button', { name: '稍後再說', exact: true }).click();
      } else if (closer === 'Esc') {
        await page.keyboard.press('Escape');
      } else {
        await closeButton(popup).click();
      }
      await expect(popup, `${closer}：彈窗應關閉`).toBeHidden();

      // 焦點在清單標題的「新增餐點」（觸發元素＝開啟這張新增表單的按鈕，缺口 (a)），不是結果區的「新增午餐餐點」
      await expect(listAddButton(page), `${closer}：關閉彈窗後焦點應回到清單標題的「新增餐點」`).toBeFocused();
      await expect(page.getByRole('button', { name: /^[＋+]?\s*新增午餐餐點$/ }), `${closer}：焦點不在結果區的「新增午餐餐點」`).not.toBeFocused();

      // 午餐已變成 2 個，頁內提示常駐
      expect(await badgeCounts(page), `${closer}：午餐變成 2 個`).toEqual({ 早餐: 0, 午餐: 2, 晚餐: 1, 宵夜: 0 });
      await expect(page.getByText('還差 1 個', { exact: true })).toBeVisible();
    } finally {
      cleanupError = await closeApp(launched);
    }
    if (cleanupError) throw cleanupError;
  }
});

// =====================================================================================================================
// AC-20（契約 v3.13 §7.7、§7.1.3，followups Q-47，2027-01-02）：「帶我去看」關閉表單後焦點回到開啟這張表單的按鈕
// =====================================================================================================================

test('帶我去看關閉表單後焦點回到開啟表單的按鈕', async () => {
  test.setTimeout(300_000);
  // 午餐只有 2 個餐點，其中「滷肉飯」勾午餐與晚餐，我正在看午餐（頁內提示「還差 1 個」）
  const seeds: readonly MealSeed[] = [
    { name: '滷肉飯', periods: ['午餐', '晚餐'] },
    { name: '牛肉麵', periods: ['午餐'] },
  ];
  const ways = [
    { how: '清單標題「新增餐點」', expectFocus: 'list' },
    { how: '結果區「新增午餐餐點」', expectFocus: 'result' },
    { how: '不足彈窗「新增午餐餐點」', expectFocus: 'result' },
  ] as const;

  for (const way of ways) {
    const { how } = way;
    let launched: Launched;
    if (how === '不足彈窗「新增午餐餐點」') {
      // 開啟 App 時自動跳出「午餐還不能轉盤」彈窗：不讓 launchApp 關掉它（mainScreen: false），自己等分頁
      launched = await launchApp({ meals: seeds, mainScreen: false, size: { kind: 'content', width: WIDE.width, height: WIDE.height } });
    } else {
      // 開啟時的不足彈窗由 launchApp 以「稍後再說」關閉，再切到午餐
      launched = await launchWithMeals({ meals: seeds, tab: '午餐' });
    }
    let cleanupError: unknown;
    try {
      const { page, userDataDir } = launched;
      let popup: Locator | null = null;
      if (how === '不足彈窗「新增午餐餐點」') {
        await expect(page.getByRole('tab')).toHaveCount(4);
        // 四個時段都不足 3 個，開啟時預選的時段（依電腦時間）一定跳窗
        await expect(popupOf(page), `${how}：開啟時停在不足時段，應自動跳出彈窗`).toBeVisible();
        if ((await popupOf(page, '午餐').count()) === 0) {
          await popupOf(page).getByRole('button', { name: '稍後再說', exact: true }).click();
          await expect(popupOf(page)).toBeHidden();
          await tabOf(page, '午餐').click();
        }
        popup = popupOf(page, '午餐');
        await expect(popup, `${how}：午餐只有 2 個，應跳出「午餐還不能轉盤」彈窗`).toBeVisible();
      }

      expect(await badgeCounts(page), `${how}：起始午餐 2 個、晚餐 1 個`).toEqual({ 早餐: 0, 午餐: 2, 晚餐: 1, 宵夜: 0 });
      const baseline = readMealsBytes(userDataDir);

      // 開啟新增表單
      if (how === '清單標題「新增餐點」') {
        await listAddButton(page).click();
      } else if (how === '結果區「新增午餐餐點」') {
        await resultAddButton(page, '午餐').click();
      } else if (popup !== null) {
        await popup.getByRole('button', { name: /^[＋+]?\s*新增午餐餐點$/ }).click();
        await expect(popup, `${how}：按「新增午餐餐點」後彈窗關閉`).toBeHidden();
      }
      const dialog = formDialog(page);
      await expect(dialog, `${how}：新增表單開啟`).toBeVisible();

      // 輸入「滷肉飯」：已在午餐清單中，提示「帶我去看」（取得焦點）
      await nameInput(dialog).fill('滷肉飯');
      await expectModifyMode(page);
      await expectTitleOnly(dialog, titleInList('滷肉飯', '午餐'));
      await expect(goSeeButton(dialog), `${how}：「帶我去看」取得焦點`).toBeFocused();
      await goSeeButton(dialog).click();

      // 表單關閉、沒有儲存任何變更，清單標示「你剛才輸入的」
      await expect(dialog, `${how}：按「帶我去看」後表單關閉`).toBeHidden();
      await page.waitForTimeout(1000);
      expect(sameBytes(userDataDir, baseline), `${how}：帶我去看不得儲存任何變更`).toBe(true);
      expect(await badgeCounts(page), `${how}：餐點數不變`).toEqual({ 早餐: 0, 午餐: 2, 晚餐: 1, 宵夜: 0 });
      await expect(rowNamed(page, '滷肉飯').getByText('你剛才輸入的', { exact: true }), `${how}：清單標示「你剛才輸入的」`).toBeVisible();
      await expectNoPopup(page, `${how}：帶我去看不儲存，不應再跳不足彈窗`);

      // 焦點回到開啟這張表單的按鈕（§7.1.3、§7.7）
      if (way.expectFocus === 'list') {
        await expect(listAddButton(page), `${how}：焦點應回到清單標題的「新增餐點」`).toBeFocused();
        await expect(resultAddButton(page, '午餐'), `${how}：焦點不在結果區的「新增午餐餐點」`).not.toBeFocused();
      } else {
        await expect(resultAddButton(page, '午餐'), `${how}：焦點應回到結果區的「新增午餐餐點」`).toBeFocused();
        await expect(listAddButton(page), `${how}：焦點不在清單標題的「新增餐點」`).not.toBeFocused();
      }
      await expect(page.getByText('還差 1 個', { exact: true }), `${how}：頁內提示「還差 1 個」`).toBeVisible();
    } finally {
      cleanupError = await closeApp(launched);
    }
    if (cleanupError) throw cleanupError;
  }
});
