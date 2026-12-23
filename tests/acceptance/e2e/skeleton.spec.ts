// QA 驗收測試：Issue #10 AC-2、AC-3、AC-4、AC-5、AC-8（AC-1、AC-6、AC-7 為手動步驟，不在此檔）
// 依據：Issue #10「測試目錄與驗收測試契約」「Electron 視窗資安基線」「驗收條件」「驗收測試」。
//
// 假設（Issue 未明確定義，採最保守寫法；見 QA 回報的待釐清問題）：
//  - 以 `@playwright/test` 執行，測試從專案根目錄啟動（npm script 的 cwd）。
//  - 以 `electron.launch({ args: ['.'] })` 啟動：由 package.json 的 `main` 指向 `build` 的產出，
//    不寫死 build 產物路徑。
//  - 每個測試都用全新的暫存目錄作為 HUNGER_TEST_USER_DATA_DIR（契約：彼此不共用資料）。
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { _electron as electron, expect, test } from '@playwright/test';
import type { ElectronApplication, Page } from '@playwright/test';

interface Launched {
  app: ElectronApplication;
  page: Page;
  userDataDir: string;
}

async function launchApp(): Promise<Launched> {
  const userDataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'hunger-e2e-'));
  const env: Record<string, string> = {};
  for (const [key, value] of Object.entries(process.env)) {
    if (value !== undefined) env[key] = value;
  }
  // 不要讓外部環境影響測試：故障注入一律不開；ELECTRON_RUN_AS_NODE 會讓 Electron 變成純 Node。
  delete env.HUNGER_TEST_FAULTS;
  delete env.ELECTRON_RUN_AS_NODE;
  env.HUNGER_TEST_USER_DATA_DIR = userDataDir;

  const app = await electron.launch({ args: ['.'], cwd: process.cwd(), env });
  const page = await app.firstWindow();
  await page.waitForLoadState('load');
  return { app, page, userDataDir };
}

// 關閉 App 並刪除暫存目錄。清理失敗（例如 Windows 上行程未結束而 EBUSY）時「回傳」錯誤而不是拋出：
// 在 finally 中拋出會蓋掉 try 區塊內原本的斷言錯誤。呼叫端的寫法：
//   finally { cleanupError = await closeApp(launched); }
//   if (cleanupError) throw cleanupError;   // 只有 try 區塊成功才會執行到這行
// 所以原本的斷言錯誤優先保留（清理失敗只記錄），沒有原錯誤時清理失敗仍讓測試失敗（W-7：行程沒結束屬於 App 的缺陷）。
async function closeApp({ app, userDataDir }: Launched): Promise<unknown> {
  await app.close().catch(() => undefined);
  try {
    fs.rmSync(userDataDir, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
    return undefined;
  } catch (error) {
    console.warn(`清理暫存目錄失敗：${userDataDir}`, error);
    return error;
  }
}

test('啟動後顯示 Hunger 視窗與頁首品牌', async () => {
  const launched = await launchApp();
  let cleanupError: unknown;
  try {
    const { app, page } = launched;

    // 只有一個視窗，標題為「Hunger」（視窗標題，即標題列顯示的文字）
    const titles = await app.evaluate(({ BrowserWindow }) =>
      BrowserWindow.getAllWindows().map((w) => w.getTitle()),
    );
    expect(titles).toEqual(['Hunger']);
    expect(app.windows()).toHaveLength(1);

    // 頁首顯示「Hunger」與副標「現在吃什麼」（以可見文字定位）
    const brand = page.getByText('Hunger', { exact: true }).first();
    const subtitle = page.getByText('現在吃什麼', { exact: true }).first();
    await expect(brand).toBeVisible();
    await expect(subtitle).toBeVisible();

    // 頁首左側（Issue：「頁首左側為品牌圖示、「Hunger」與副標「現在吃什麼」」）
    const innerWidth = await page.evaluate(() => window.innerWidth);
    for (const locator of [brand, subtitle]) {
      const box = await locator.boundingBox();
      expect(box).not.toBeNull();
      expect(box!.x + box!.width / 2).toBeLessThan(innerWidth / 2);
    }
  } finally {
    cleanupError = await closeApp(launched);
  }
  if (cleanupError) throw cleanupError;
});

test('主視窗啟用 contextIsolation、sandbox 並關閉 nodeIntegration', async () => {
  const launched = await launchApp();
  let cleanupError: unknown;
  try {
    const { app, page } = launched;

    // webContents.getLastWebPreferences() 是 Electron 內部方法，不是公開 API（不在官方 API 文件與
    // electron.d.ts，只存在於 Electron 原始碼；Issue #10 測試工具契約 W-6、Amber 裁決 K2 保留），
    // 也不是 App 提供的測試 hook：App 不需要、也不得為 AC-3 新增任何測試用 hook。它回傳實際生效的值；
    // 因為公開型別沒有這個方法，所以在測試內用型別斷言呼叫。
    // Electron 升級後若方法被移除或改名，optional call 會讓 prefs 變成 undefined，下方嚴格相等會失敗，不會誤判為通過。
    // Issue 要求明確設定這三項，所以用嚴格相等（不接受 undefined 的預設值）。
    const prefs = await app.evaluate(({ BrowserWindow }) => {
      // 型別只在編譯期存在（Playwright 轉譯後會移除），欄位型別依 Issue W-6 與 Electron WebPreferences。
      type LastWebPreferences =
        | { contextIsolation?: boolean; nodeIntegration?: boolean; sandbox?: boolean }
        | undefined;
      type WebContentsWithLastPrefs = { getLastWebPreferences?: () => LastWebPreferences };
      const wins = BrowserWindow.getAllWindows();
      const p = (wins[0].webContents as unknown as WebContentsWithLastPrefs).getLastWebPreferences?.();
      return {
        windowCount: wins.length,
        contextIsolation: p?.contextIsolation,
        nodeIntegration: p?.nodeIntegration,
        sandbox: p?.sandbox,
      };
    });
    expect(prefs.windowCount).toBe(1);
    expect(prefs.contextIsolation).toBe(true);
    expect(prefs.nodeIntegration).toBe(false);
    expect(prefs.sandbox).toBe(true);

    // 行為佐證：renderer 的主世界拿不到 Node 的 require
    const hasRequire = await page.evaluate(() => typeof (window as unknown as { require?: unknown }).require);
    expect(hasRequire).toBe('undefined');
  } finally {
    cleanupError = await closeApp(launched);
  }
  if (cleanupError) throw cleanupError;
});

test('拒絕開新視窗、導向與對外連線', async () => {
  const launched = await launchApp();
  let cleanupError: unknown;
  try {
    const { app, page } = launched;

    // 在 main process 掛上純觀察用的記錄：
    //  - webRequest.onSendHeaders：只在請求「真的要送出」時觸發（CSP 在 renderer 就擋掉的不會觸發）
    //  - shell.openExternal 換成記錄器（契約：main 必須經由 shell 模組物件呼叫）
    await app.evaluate(({ session, shell }) => {
      const g = globalThis as unknown as { __qa: { sent: string[]; external: string[] } };
      g.__qa = { sent: [], external: [] };
      session.defaultSession.webRequest.onSendHeaders(
        { urls: ['http://*/*', 'https://*/*'] },
        (details) => {
          g.__qa.sent.push(details.url);
        },
      );
      shell.openExternal = async (url: string) => {
        g.__qa.external.push(url);
      };
    });

    const newWindows: string[] = [];
    app.on('window', (w) => newWindows.push(w.url()));
    const urlBefore = page.url();

    // 1. window.open
    await page.evaluate(() => {
      window.open('https://example.com');
    });
    // 2. 導向外部網址
    await page.evaluate(() => {
      window.location.href = 'https://example.com';
    });
    // 3. fetch 外部網址：被 CSP connect-src 'none' 擋下 → 應該 reject
    const fetchOutcome = await page.evaluate(async () => {
      try {
        await fetch('https://example.com');
        return 'resolved';
      } catch {
        return 'rejected';
      }
    });
    expect(fetchOutcome).toBe('rejected');

    // 負向斷言：讓「若有被放行就會發生」的非同步事件有時間發生
    await page.waitForTimeout(1500);

    // 沒有新視窗（Playwright 看到的、Electron 實際的都要是 1 個）
    expect(newWindows).toEqual([]);
    expect(app.windows()).toHaveLength(1);
    const windowCount = await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().length);
    expect(windowCount).toBe(1);

    // App 視窗網址不變
    expect(page.url()).toBe(urlBefore);

    // 沒有任何對外請求送出、也沒有開外部瀏覽器
    const qa = await app.evaluate(
      () => (globalThis as unknown as { __qa: { sent: string[]; external: string[] } }).__qa,
    );
    expect(qa.sent).toEqual([]);
    expect(qa.external).toEqual([]);
  } finally {
    cleanupError = await closeApp(launched);
  }
  if (cleanupError) throw cleanupError;
});

test('啟動期間沒有任何 http 或 https 請求', async () => {
  const launched = await launchApp();
  let cleanupError: unknown;
  try {
    const { app, page } = launched;
    const isRemote = (url: string) => /^https?:/i.test(url);

    // (a) 啟動時那一次載入：用 renderer 的 Resource／Navigation Timing 檢查（含字型、圖示、樣式、腳本）
    await page.evaluate(() => document.fonts.ready);
    const startupUrls = await page.evaluate(() =>
      [...performance.getEntriesByType('navigation'), ...performance.getEntriesByType('resource')].map(
        (entry) => entry.name,
      ),
    );
    expect(startupUrls.length).toBeGreaterThan(0); // 至少有頁面文件本身
    expect(startupUrls.filter(isRemote)).toEqual([]);

    // (b) 再載入一次，同時由 Playwright 與 main 的 webRequest 觀察每一個請求
    await app.evaluate(({ session }) => {
      const g = globalThis as unknown as { __qaSent: string[] };
      g.__qaSent = [];
      session.defaultSession.webRequest.onSendHeaders(
        { urls: ['http://*/*', 'https://*/*'] },
        (details) => {
          g.__qaSent.push(details.url);
        },
      );
    });
    const requested: string[] = [];
    page.on('request', (request) => requested.push(request.url()));
    await page.reload();
    await page.waitForLoadState('load');
    await page.evaluate(() => document.fonts.ready);

    expect(requested.length).toBeGreaterThan(0);
    expect(requested.filter(isRemote)).toEqual([]);
    const sent = await app.evaluate(
      () => (globalThis as unknown as { __qaSent: string[] }).__qaSent,
    );
    expect(sent).toEqual([]);
  } finally {
    cleanupError = await closeApp(launched);
  }
  if (cleanupError) throw cleanupError;
});

test('未打包時以 HUNGER_TEST_USER_DATA_DIR 作為 userData', async () => {
  const launched = await launchApp();
  let cleanupError: unknown;
  try {
    const { app, userDataDir } = launched;
    const info = await app.evaluate(({ app: electronApp }) => ({
      isPackaged: electronApp.isPackaged,
      userData: electronApp.getPath('userData'),
    }));
    expect(info.isPackaged).toBe(false);
    expect(path.resolve(info.userData)).toBe(path.resolve(userDataDir));
  } finally {
    cleanupError = await closeApp(launched);
  }
  if (cleanupError) throw cleanupError;
});
