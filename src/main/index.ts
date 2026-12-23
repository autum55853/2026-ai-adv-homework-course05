import { join } from 'node:path';
import { app, BrowserWindow } from 'electron';
import { devServerUrl } from '../shared/dev-server-url';
import { testOverrides } from '../shared/test-overrides';

// 測試用覆寫：判斷集中在 testOverrides，這裡只傳入 app.isPackaged 與 process.env，依回傳值行動。
// 必須在 app ready 之前設定 userData。
const overrides = testOverrides(app.isPackaged, process.env);
if (overrides.userDataDir !== null) {
  app.setPath('userData', overrides.userDataDir);
}

function createMainWindow(): void {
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
}

void app.whenReady().then(createMainWindow);

app.on('window-all-closed', () => {
  app.quit();
});
