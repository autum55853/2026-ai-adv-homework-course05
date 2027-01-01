// 設定檔 hunger-settings.json 的資料規則（契約 §2.3、Issue #21「完成狀態的保存」）。
// main 與測試共用；目前只有「首次使用引導是否已完成」一個設定。

export const SETTINGS_FILE_NAME = 'hunger-settings.json';
const SETTINGS_VERSION = 1;

export interface Settings {
  onboardingCompleted: boolean;
}

// 解析設定檔內容。「損毀」＝非 JSON、不是物件（含 []、null）、頂層鍵不是剛好 version 與 onboardingCompleted、
// version 不是 1、onboardingCompleted 不是布林（契約 §2.1.3、§2.1.4、§2.3.1、§2.3.2）；損毀回傳 null。
export function parseSettings(text: string): Settings | null {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    return null;
  }
  if (typeof data !== 'object' || data === null || Array.isArray(data)) return null;
  const record = data as Record<string, unknown>;
  const keys = Object.keys(record).sort();
  if (keys.length !== 2 || keys[0] !== 'onboardingCompleted' || keys[1] !== 'version') return null;
  if (record.version !== SETTINGS_VERSION || typeof record.onboardingCompleted !== 'boolean') return null;
  return { onboardingCompleted: record.onboardingCompleted };
}

// 寫出檔案內容：UTF-8、無 BOM、一個 JSON 物件（契約 §2.1.2）。
export function serializeSettings(settings: Settings): string {
  return `${JSON.stringify({ version: SETTINGS_VERSION, onboardingCompleted: settings.onboardingCompleted }, null, 2)}\n`;
}
