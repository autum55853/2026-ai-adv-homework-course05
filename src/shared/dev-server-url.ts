// 只有 `electron-vite dev` 會設定 ELECTRON_RENDERER_URL；未打包且網址為本機 http dev server 時才採用。
// 網址不合法（含空字串）時回傳 null，不丟例外，讓呼叫端退回載入 build 產物。
export function devServerUrl(isPackaged: boolean, raw: string | undefined): string | null {
  if (isPackaged || raw === undefined) return null;
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    return null;
  }
  return url.protocol === 'http:' && url.hostname === 'localhost' ? url.href : null;
}
