import { randomUUID } from 'node:crypto';
import { join } from 'node:path';
import { app, BrowserWindow, ipcMain } from 'electron';
import type { IpcMainInvokeEvent } from 'electron';
import { devServerUrl } from '../shared/dev-server-url';
import { IPC_CHANNELS } from '../shared/hunger-api';
import { createMealService } from '../shared/meal-service';
import { formatTimestamp } from '../shared/meals';
import { createQuitGate } from '../shared/quit-gate';
import { testOverrides } from '../shared/test-overrides';
import { createMealsFile } from './meals-file';
import { createSettingsFile } from './settings-file';

// 測試用覆寫：判斷集中在 testOverrides，這裡只傳入 app.isPackaged 與 process.env，依回傳值行動。
// 必須在 app ready 之前設定 userData。
const overrides = testOverrides(app.isPackaged, process.env);
if (overrides.userDataDir !== null) {
  app.setPath('userData', overrides.userDataDir);
}

function createMainWindow(): BrowserWindow {
  const win = new BrowserWindow({
    width: 1280,
    height: 800,
    title: 'Hunger',
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  // 資安基線：不開新視窗、不導向其他頁面（SEC-A #4）。不呼叫 shell.openExternal。
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  win.webContents.on('will-navigate', (event) => {
    event.preventDefault();
  });

  // 測試、CI 與正式版不會設定 ELECTRON_RENDERER_URL，一律從 build 產物載入（E-3）。
  const devUrl = devServerUrl(app.isPackaged, process.env['ELECTRON_RENDERER_URL']);
  if (devUrl !== null) {
    void win.loadURL(devUrl);
  } else {
    void win.loadFile(join(__dirname, '../renderer/index.html'));
  }
  return win;
}

// IPC 一律用 ipcMain.handle（契約 §5.11），main 不主動推送任何資料給 renderer（§3.1.5）。
// 只受理主視窗主框架送來的請求；請求內容在 meal-service 重新驗證，renderer 的檢查不當作防護（SEC-C #6）。
function registerIpc(win: BrowserWindow): void {
  const service = createMealService({
    file: createMealsFile(app.getPath('userData')),
    settings: createSettingsFile(app.getPath('userData')),
    newId: randomUUID,
    now: () => {
      const now = new Date();
      return formatTimestamp(now, -now.getTimezoneOffset());
    },
  });
  const trusted = (event: IpcMainInvokeEvent): boolean =>
    event.sender === win.webContents && event.senderFrame === win.webContents.mainFrame;

  ipcMain.handle(IPC_CHANNELS.getInitialState, (event) =>
    trusted(event) ? service.getInitialState() : { ok: false, error: 'invalid-input' },
  );
  ipcMain.handle(IPC_CHANNELS.addMeal, (event, args: unknown) =>
    trusted(event) ? service.addMeal(args) : { ok: false, error: 'invalid-input' },
  );
  ipcMain.handle(IPC_CHANNELS.editMeal, (event, args: unknown) =>
    trusted(event) ? service.editMeal(args) : { ok: false, error: 'invalid-input' },
  );
  ipcMain.handle(IPC_CHANNELS.updateMealPeriods, (event, args: unknown) =>
    trusted(event) ? service.updateMealPeriods(args) : { ok: false, error: 'invalid-input' },
  );
  ipcMain.handle(IPC_CHANNELS.deleteMeal, (event, args: unknown) =>
    trusted(event) ? service.deleteMeal(args) : { ok: false, error: 'invalid-input' },
  );
  ipcMain.handle(IPC_CHANNELS.completeOnboarding, (event, args: unknown) =>
    trusted(event) ? service.completeOnboarding(args) : { ok: false, error: 'invalid-input' },
  );

  // 結束 App 之前（視窗關閉後的 window-all-closed、app.quit、系統關機都會先送 before-quit）等進行中的寫入完成，
  // 否則「引導已完成」旗標這類沒有畫面等待的寫入，會在 Windows 寫檔較慢時隨 App 關閉而遺失（L-023）。
  app.on('before-quit', createQuitGate(() => service.whenIdle(), () => app.quit()));
}

void app.whenReady().then(() => {
  const win = createMainWindow();
  registerIpc(win);
});

app.on('window-all-closed', () => {
  app.quit();
});
