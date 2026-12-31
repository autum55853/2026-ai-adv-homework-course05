// 驗收測試共用的啟動模組（契約 docs/specs/test-contract.md §9.1，QA 負責維護）。
// 這不是 *.spec.ts，Playwright 不會把它當成測試；各測試檔只從這裡 import 啟動、種子、尺寸、彈窗處理等 helper，
// 不再各自複製。啟動一律經 launchApp(plan)，日後要改啟動方式只改這裡。
//
// 對應契約條文：
//  - §9.2 LaunchPlan 形狀、§9.3 種子、§9.4 啟動後的步驟、§9.5 共用 helper
//  - §2.2 hunger-meals.json、§2.3 hunger-settings.json（種子格式）、§2.6.2／§2.7 App 檔案辨識（appFiles；
//    v3.8 §2.7.3 非預期檔案＝AppFiles.unexpected，followups Q-32）
//  - §4.2.2 setFaults／liftFaults、§4.4.3 forceNextResult（Q-18）、§5.1 fakeOpenExternal、§6.2.4 applySize
//  - §5.11 installIpcMonitor／ipcCalls（v3.6，followups Q-25）、§9.2.1 plan 欄位語意與誤用防呆（Q-27）、§9.2.2 Launched.output（Q-26）
//
// 契約沒有定義、本檔採用的解讀見各函式的註解（標「解讀」）；QA 回報已列為待釐清問題。
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { _electron as electron, expect } from '@playwright/test';
import type { ElectronApplication, Page } from '@playwright/test';

// ---------- 型別與常數 ----------

export const LABELS = ['早餐', '午餐', '晚餐', '宵夜'] as const;
export type Label = (typeof LABELS)[number];

// 時段 id（契約 §3.2），順序即固定順序
const PERIOD_IDS: Readonly<Record<Label, string>> = {
  早餐: 'breakfast',
  午餐: 'lunch',
  晚餐: 'dinner',
  宵夜: 'latenight',
};

// 視窗尺寸（契約 §6.2.4）：'outer'＝外框（setSize／getSize）；'content'＝內容區（setContentSize／innerWidth×innerHeight）
export interface WindowSize {
  kind: 'outer' | 'content';
  width: number;
  height: number;
}

const WIDE: WindowSize = { kind: 'content', width: 1280, height: 800 };

export interface MealSeed {
  name: string;
  periods: readonly Label[];
}

export interface LaunchPlan {
  // 依建立順序；給了就以種子寫入 hunger-meals.json，不經畫面新增。給空陣列＝空餐點庫（§9.3）；不給＝不寫餐點庫檔。
  meals?: readonly MealSeed[];
  // 預設 'completed'（寫入已完成的設定檔）；'show'＝不寫設定檔、meals 必須未給或為空（第一次使用，引導會出現）
  onboarding?: 'completed' | 'show';
  // 啟動後切到的時段；預設第一個餐點的第一個時段
  tab?: Label;
  // 沿用既有目錄（重開 App）；不給則新建暫存目錄
  userDataDir?: string;
  // 啟動前再放檔案（損毀檔、紀錄檔等）；在種子寫完之後執行，所以可以覆寫種子
  beforeLaunch?: (userDataDir: string) => void;
  // HUNGER_TEST_FAULTS（契約 §4.3）
  faults?: readonly string[];
  // false：只啟動並在有給 size 時套用尺寸，不做 §9.4 的等分頁、略過引導、關彈窗、切分頁（契約 §9.2.1）。
  // 用於錯誤畫面（#25、#26），或開啟時的彈窗／引導本身是受測對象（#14）；預設 true
  mainScreen?: boolean;
  // 準備完成後調整尺寸（§6.2.4）；預設內容區 1280×800
  size?: WindowSize;
}

// main 程序的 stdout／stderr（契約 §9.2.2）：在 electron.launch 之後立刻開始收集，只讀，不影響其他測試
export interface ProcessOutput {
  stdout: Buffer[];
  stderr: Buffer[];
}

export interface Launched {
  app: ElectronApplication;
  page: Page;
  userDataDir: string;
  output: ProcessOutput;
}

// ---------- 種子（契約 §9.3、§2.2、§2.3） ----------

// createdAt 的固定基準時間（§2.1.5 格式，本機時間位移固定為 +08:00）；每筆加 1 秒
const SEED_BASE_MS = Date.parse('2026-12-25T12:00:00+08:00');
const SEED_OFFSET_MS = 8 * 60 * 60 * 1000;

function seedTime(index: number): string {
  return `${new Date(SEED_BASE_MS + index * 1000 + SEED_OFFSET_MS).toISOString().slice(0, 19)}+08:00`;
}

function seedId(index: number): string {
  return `m-${String(index + 1).padStart(4, '0')}`;
}

function writeJson(file: string, value: unknown): void {
  // UTF-8、無 BOM（§2.1.2）
  fs.writeFileSync(file, JSON.stringify(value, null, 2), 'utf8');
}

// 依 plan 寫入 hunger-meals.json 與 hunger-settings.json（啟動前呼叫）
function writeSeeds(userDataDir: string, plan: LaunchPlan): void {
  fs.mkdirSync(userDataDir, { recursive: true });
  const onboarding = plan.onboarding ?? 'completed';
  if (onboarding === 'show' && plan.meals !== undefined && plan.meals.length > 0) {
    throw new Error("launchApp：onboarding 為 'show'（第一次使用）時 meals 必須未給或為空（契約 §9.2）");
  }
  if (plan.meals !== undefined) {
    writeJson(path.join(userDataDir, 'hunger-meals.json'), {
      version: 1,
      meals: plan.meals.map((meal, index) => ({
        id: seedId(index),
        name: meal.name,
        // App 寫出時依 §3.2 的固定順序；種子也照這個順序
        periods: LABELS.filter((label) => meal.periods.includes(label)).map((label) => PERIOD_IDS[label]),
        createdAt: seedTime(index),
      })),
    });
  }
  if (onboarding === 'completed') {
    writeJson(path.join(userDataDir, 'hunger-settings.json'), { version: 1, onboardingCompleted: true });
  }
}

// ---------- 啟動與關閉 ----------

// 啟動 App 並準備初始狀態（契約 §9.4）。唯一的啟動入口。
//
// 解讀（契約未明寫）：
//  - plan.meals 未給＝不寫 hunger-meals.json（「引導已完成但餐點庫不存在」，§9.3），主畫面不會出現；
//    要「空餐點庫」必須明確給 meals: []。未給且 onboarding 為 'completed'、mainScreen 不是 false 時，launchApp 開頭直接 throw（§9.2.1）。
//  - onboarding 為 'show' 時引導就是受測對象，所以不略過引導、不處理彈窗、不切分頁（只等分頁出現並調成預設尺寸）。
export async function launchApp(plan: LaunchPlan = {}): Promise<Launched> {
  // 誤用防呆（契約 §9.2.1，P-06）：meals 未給＝不寫餐點庫檔；搭配「引導已完成」會停在「找不到餐點資料」畫面，
  // 主畫面永遠不會出現，等分頁會一路等到逾時、錯誤訊息看不出原因，所以在啟動前就直接拋出。
  if (plan.meals === undefined && (plan.onboarding ?? 'completed') === 'completed' && plan.mainScreen !== false) {
    throw new Error(
      "launchApp：meals 未給且 onboarding 為 'completed'（預設）時不會寫入餐點庫檔，App 會停在「找不到餐點資料」畫面，主畫面不會出現。" +
        "要空餐點庫請給 meals: []；要測「找不到餐點資料」畫面請加 mainScreen: false（契約 §9.2.1）",
    );
  }
  const userDataDir = plan.userDataDir ?? fs.mkdtempSync(path.join(os.tmpdir(), 'hunger-e2e-'));
  writeSeeds(userDataDir, plan);
  plan.beforeLaunch?.(userDataDir);

  const env: Record<string, string> = {};
  for (const [key, value] of Object.entries(process.env)) {
    if (value !== undefined) env[key] = value;
  }
  // 不要讓外部環境影響測試：故障注入只由 plan 指定；ELECTRON_RUN_AS_NODE 會讓 Electron 變成純 Node。
  delete env.HUNGER_TEST_FAULTS;
  delete env.ELECTRON_RUN_AS_NODE;
  env.HUNGER_TEST_USER_DATA_DIR = userDataDir;
  if (plan.faults !== undefined && plan.faults.length > 0) env.HUNGER_TEST_FAULTS = plan.faults.join(',');

  const app = await electron.launch({ args: ['.'], cwd: process.cwd(), env });
  // 契約 §9.2.2：electron.launch 之後立刻掛上 main 程序的 stdout／stderr 收集（在等視窗之前，才不會漏掉啟動輸出）
  const output: ProcessOutput = { stdout: [], stderr: [] };
  const child = app.process();
  child.stdout?.on('data', (chunk: Buffer | string) => output.stdout.push(Buffer.from(chunk)));
  child.stderr?.on('data', (chunk: Buffer | string) => output.stderr.push(Buffer.from(chunk)));
  const launched: Launched = { app, page: await app.firstWindow(), userDataDir, output };
  try {
    const { page } = launched;
    await page.waitForLoadState('load');
    // 一般動畫為預設（需要立即結果的測試再自行切成減少動畫）
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    if (plan.mainScreen === false) {
      if (plan.size !== undefined) await applySize(app, page, plan.size);
      return launched;
    }
    // 引導顯示時背景可能 inert／aria-hidden（契約 §7.1.3），所以用 CSS 選擇器數分頁
    await expect(page.locator('[role="tab"]')).toHaveCount(4);
    await applySize(app, page, WIDE);

    if ((plan.onboarding ?? 'completed') === 'completed') {
      // 種子已完成引導時引導不會出現，skipOnboardingIfShown 保留作保險；開啟時預選的時段依電腦時間，
      // 可能停在不足時段，所以 dismissAnyPopup 仍必要（資料載入需要一點時間，所以多等一下）。
      const skipped = await skipOnboardingIfShown(page, 1500);
      await dismissAnyPopup(page, skipped ? 300 : 600);
      const target = plan.tab ?? plan.meals?.[0]?.periods[0];
      if (target !== undefined) await selectTab(page, target);
    }
    if (plan.size !== undefined) await applySize(app, page, plan.size);
  } catch (error) {
    await closeApp(launched);
    throw error;
  }
  return launched;
}

// 關閉 App 並刪除暫存目錄。清理失敗時「回傳」錯誤而不是拋出（理由同 skeleton.spec.ts：
// finally 中拋出會蓋掉 try 區塊內原本的斷言錯誤）。呼叫端的寫法：
//   finally { cleanupError = await closeApp(launched); }
//   if (cleanupError) throw cleanupError;
// 需要「關閉後同目錄重開」的測試，先自己 app.close()，最後一次再呼叫 closeApp。
export async function closeApp({ app, userDataDir }: Launched): Promise<unknown> {
  await app.close().catch(() => undefined);
  try {
    // 測試可能把資料檔做成資料夾，force 遞迴刪除即可
    fs.rmSync(userDataDir, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
    return undefined;
  } catch (error) {
    console.warn(`清理暫存目錄失敗：${userDataDir}`, error);
    return error;
  }
}

// ---------- 引導與彈窗（契約 §9.5） ----------

// 看到「略過引導」就按；timeoutMs 內都沒出現回傳 false
export async function skipOnboardingIfShown(page: Page, timeoutMs: number): Promise<boolean> {
  const skip = page.getByRole('button', { name: '略過引導', exact: true });
  try {
    await skip.waitFor({ state: 'visible', timeout: timeoutMs });
  } catch {
    return false;
  }
  await skip.click();
  await expect(skip).toBeHidden();
  return true;
}

const ANY_POPUP = /(早餐|午餐|晚餐|宵夜)(還不能轉盤|只剩 \d 個餐點)/;

// 把已經開著的不足彈窗關掉；沒有就什麼都不做。立即判斷（只看當下 DOM），不等待、不靠逾時。
// 彈窗開著時背景 .app-shell 是 inert，點不到分頁與任何按鈕，所以要在點擊之前先確認。
async function dismissPopupIfOpen(page: Page): Promise<void> {
  const popup = page.getByRole('dialog', { name: ANY_POPUP });
  if ((await popup.count()) === 0) return;
  await popup.getByRole('button', { name: '稍後再說', exact: true }).click();
  await expect(popup).toBeHidden();
}

// 名稱符合 ANY_POPUP 的 dialog 若出現就按「稍後再說」。
// timeoutMs 只是「等它變成可見」的寬限時間，不是有沒有彈窗的判斷依據（followups Q-40）：
// App 在餐點庫載入完成時才畫出主畫面（載入前整個畫面是空的），分頁與開啟時的不足彈窗在同一次畫面更新就出現，
// 所以分頁出現之後彈窗要嘛已經在 DOM，要嘛不會出現。但慢機（Windows CI）上頁面主執行緒忙碌時，Playwright 連第一次
// 可見性檢查都可能超過 300～600ms 才跑完，逾時並不代表沒有彈窗；若這時就當沒有，接下來點分頁會一路等到 30 秒逾時（element is inert）。
// 所以逾時後改看當下 DOM：真的沒有彈窗才算沒有；已經在 DOM 就照常關掉。
export async function dismissAnyPopup(page: Page, timeoutMs: number): Promise<void> {
  const popup = page.getByRole('dialog', { name: ANY_POPUP });
  try {
    await popup.waitFor({ state: 'visible', timeout: timeoutMs });
  } catch {
    // 逾時：不下結論，交給 dismissPopupIfOpen 看當下 DOM
  }
  await dismissPopupIfOpen(page);
}

// 切到指定時段（§9.4 的「切到 tab」）。點之前先關掉已經開著的不足彈窗（背景 inert 會讓點擊一路等到逾時）；
// 點分頁後可能跳不足彈窗，一併關掉。
export async function selectTab(page: Page, label: Label): Promise<void> {
  await dismissPopupIfOpen(page);
  await page.locator('[role="tab"]').filter({ hasText: label }).click();
  await dismissAnyPopup(page, 500);
  await expect(page.getByText(`${label}的餐點`, { exact: true })).toBeVisible();
}

// ---------- 視窗尺寸（契約 §6.2.4） ----------

function outerSizeOf(app: ElectronApplication): Promise<number[]> {
  return app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].getSize());
}

// 等版面重排完成（兩個 animation frame ＋ 一小段時間）
async function settleLayout(page: Page): Promise<void> {
  await page.evaluate(() => new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))));
  await page.waitForTimeout(200);
}

// 把視窗調成指定尺寸並等到讀回值相符、版面重排完成。
// 'outer'：setSize 後 getSize 要等於指定值（低於最小尺寸時 Electron 會停在最小尺寸，所以比最小更小的情境
// 〔#27 AC-1〕不用本函式驗證讀回值，由測試自己呼叫 setSize）。'content'：setContentSize 後 innerWidth×innerHeight 要等於指定值。
export async function applySize(app: ElectronApplication, page: Page, size: WindowSize): Promise<void> {
  if (size.kind === 'outer') {
    await app.evaluate(({ BrowserWindow }, s) => {
      BrowserWindow.getAllWindows()[0].setSize(s.width, s.height);
    }, size);
    await expect
      .poll(() => outerSizeOf(app), { message: `外框尺寸應為 ${size.width}×${size.height}` })
      .toEqual([size.width, size.height]);
  } else {
    await app.evaluate(({ BrowserWindow }, s) => {
      BrowserWindow.getAllWindows()[0].setContentSize(s.width, s.height);
    }, size);
    await expect
      .poll(() => page.evaluate(() => [window.innerWidth, window.innerHeight]), {
        message: `內容區尺寸應為 ${size.width}×${size.height}`,
      })
      .toEqual([size.width, size.height]);
  }
  await settleLayout(page);
}

// ---------- 故障注入（契約 §4.2.2、§4.3） ----------

// App 執行中加上故障：main 每次執行可注入故障的動作時重新取值（§4.2.1），不需要重啟
export async function setFaults(app: ElectronApplication, faults: readonly string[]): Promise<void> {
  await app.evaluate((_electron, value) => {
    process.env.HUNGER_TEST_FAULTS = value;
  }, faults.join(','));
}

// 解除故障
export async function liftFaults(app: ElectronApplication): Promise<void> {
  await app.evaluate(() => {
    delete process.env.HUNGER_TEST_FAULTS;
  });
}

// ---------- shell.openExternal（契約 §5.1） ----------

export type OpenMode = 'success' | 'fail';

// 'fail' 模式丟出的錯誤訊息；測試用它確認 App 不把錯誤訊息顯示在畫面上（#22）
export const OPEN_FAIL_MESSAGE = 'QA-SIMULATED-LAUNCH-FAILURE-7f3a';

// 把 main 的 shell.openExternal 換成記錄器：之後的呼叫只記錄 url、不開瀏覽器。
// 'success'：回傳成功；'fail'：丟出錯誤（等同真實的 openExternal 回報失敗，Promise reject）。
// 記錄放在 main 的 globalThis.__qaMaps（{ calls, mode, message }），沿用 QA 現行寫法，
// 讓各測試檔既有的 openCalls／setOpenMode 繼續可用；重複呼叫會保留既有的 calls。
export async function fakeOpenExternal(app: ElectronApplication, mode: OpenMode): Promise<void> {
  await app.evaluate(
    ({ shell }, arg) => {
      const g = globalThis as unknown as { __qaMaps?: { calls: string[]; mode: string; message: string } };
      const state = { calls: g.__qaMaps?.calls ?? [], mode: arg.mode, message: arg.message };
      g.__qaMaps = state;
      shell.openExternal = async (url: string) => {
        state.calls.push(String(url));
        if (state.mode === 'fail') throw new Error(state.message);
      };
    },
    { mode, message: OPEN_FAIL_MESSAGE },
  );
}

// ---------- App 檔案辨識（契約 §2.7） ----------

// 契約 §2.6.2 的暫存檔名
const TEMP_FILE_RE = /^hunger-(meals|settings|map-log)\.json\.\d+-[0-9a-f]{8}\.tmp$/;
// 契約 §2.5.1 的舊檔名（錨定完整比對；N 從 2 起算）
const BACKUP_FILE_RE = /^hunger-(map-log|meals)\.corrupt-\d{8}-\d{6}(-\d+)?\.json$/;
const FORMAL_FILES: readonly string[] = ['hunger-meals.json', 'hunger-settings.json', 'hunger-map-log.json'];

export interface AppFiles {
  // §2.7.4 涵蓋的所有項目（正式檔、舊檔、暫存檔殘留、非預期檔案，以及任何以 hunger- 開頭的項目），已排序
  all: string[];
  // §2.7.1 正式檔（存在者）
  formal: string[];
  // §2.7.2 舊檔（存在者）
  backups: string[];
  // §2.7.3 暫存檔殘留（符合 §2.6.2 的項目）
  tempResidue: string[];
  // §2.7.3 非預期檔案（v3.8，Amber 2026-12-29 裁決 S-08b）：以 hunger- 開頭、但不屬正式檔（§2.7.1）、舊檔（§2.7.2）、
  // 暫存檔（§2.7.3 正規表示式）任一種的項目，已排序。例：命名錯誤的暫存檔 hunger-meals.json.tmp。
  // 檢查 App 檔案（暫存檔殘留、檔案清單）的測試必須一併斷言它為空（expect(files.unexpected).toEqual([])），
  // 否則 App 的暫存檔若未照 §2.6.2 命名又沒清掉，會因為正規表示式比對不到而默默通過。
  unexpected: string[];
}

// 列出 userData 根目錄中屬於 App 資料的項目（含資料夾形式的項目）。
// userData 中其他項目（Cache、Local Storage、Preferences 等）一律不列入（§2.7.4）。
export function appFiles(dir: string): AppFiles {
  const names = fs.readdirSync(dir).sort();
  const isKnown = (name: string): boolean => FORMAL_FILES.includes(name) || BACKUP_FILE_RE.test(name) || TEMP_FILE_RE.test(name);
  return {
    all: names.filter((name) => name.startsWith('hunger-') || isKnown(name)),
    formal: names.filter((name) => FORMAL_FILES.includes(name)),
    backups: names.filter((name) => BACKUP_FILE_RE.test(name)),
    tempResidue: names.filter((name) => TEMP_FILE_RE.test(name)),
    unexpected: names.filter((name) => name.startsWith('hunger-') && !isKnown(name)),
  };
}

// ---------- 轉盤亂數（契約 §4.4、followups Q-18） ----------

// 讓「下一次」轉盤轉到第 k 個（0 起算、依 §2.2.3 順序）扇區，n 為扇區總數：
// 把頁面的全域 Math.random 換成回傳 (k + 0.5) / n 的函式（§4.4.3）。按下轉盤的當下 renderer 才取亂數（§4.4.2），
// 所以呼叫本函式後只要照常按「轉盤！」一次即可。
//
// 解讀：替換是「一次性」的——被呼叫第一次後立刻還原成原本的 Math.random 並回傳指定值，
// 之後的轉盤（含「再轉一次」）恢復真實亂數。重複呼叫不會疊加（永遠還原成最初的 Math.random）。
// 若在按下轉盤之前頁面有別的程式呼叫了 Math.random，那次呼叫會用掉指定值（現行 renderer 沒有這種呼叫；
// 日後如果有，回報主 agent 轉 Spec 處理）。
export async function forceNextResult(page: Page, k: number, n: number): Promise<void> {
  if (!Number.isInteger(n) || n < 1) throw new Error(`forceNextResult：n 必須是正整數（收到 ${n}）`);
  if (!Number.isInteger(k) || k < 0 || k >= n) throw new Error(`forceNextResult：k 必須在 0 到 ${n - 1} 之間（收到 ${k}）`);
  await page.evaluate(
    (arg) => {
      const g = globalThis as unknown as { __qaRandomOriginal?: () => number };
      g.__qaRandomOriginal ??= Math.random;
      const original = g.__qaRandomOriginal;
      Math.random = () => {
        Math.random = original;
        return (arg.k + 0.5) / arg.n;
      };
    },
    { k, n },
  );
}

// ---------- IPC 監看（契約 §5.11，followups Q-25） ----------

// 在 main 監看 IPC（S-2「重新定位不得觸發任何 IPC」，#21 AC-15、#28 AC-11）：包住 ipcMain 已登錄的 invoke 處理器，並記錄 send 型訊息。
// 契約 §5.11 規定 preload 只用 ipcRenderer.invoke、main 只用 ipcMain.handle，所以包住 _invokeHandlers 就涵蓋全部 IPC。
// 這是 Electron 45 的內部結構（ipcMain._invokeHandlers），結構不在時明確失敗（throw）而不是默默通過。
// 安裝之後的每一次 IPC 都會記在 main 的 globalThis.__qaIpc.calls；重複呼叫不會重複包裝。
// 必須在 App 已註冊 handler 之後呼叫（launchApp 回傳後即可）。
export async function installIpcMonitor(app: ElectronApplication): Promise<void> {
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

// 讀取 installIpcMonitor 安裝之後的 IPC 呼叫紀錄（每次回傳目前為止的完整清單）；尚未安裝時 throw
export async function ipcCalls(app: ElectronApplication): Promise<string[]> {
  const calls = await app.evaluate(() => (globalThis as unknown as { __qaIpc?: { calls: string[] } }).__qaIpc?.calls ?? null);
  if (calls === null) throw new Error('尚未安裝 IPC 監看（installIpcMonitor）');
  return calls;
}
