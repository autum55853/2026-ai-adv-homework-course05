// QA 驗收測試：Issue #24 AC-6、AC-7（另加五個「額外」測試）
// 依據：Issue #24「驗收測試介面」：src/shared/backup-name.ts 匯出
//   backupFileName(base: string, now: Date, exists: (fileName: string) => boolean): string
//   isMapLogBackup(fileName: string): boolean
// 規格：「規則或規格」步驟 1（錨定格式 ^hunger-map-log\.corrupt-\d{8}-\d{6}(-\d+)?\.json$，禁止寬鬆比對，SEC-D #1）、步驟 4（SEC-C #1）；
//       Issue #10「測試目錄與驗收測試契約」模組表（15a 沿用 backupFileName，base 可為 hunger-meals）。
//
// 額外測試（Issue 驗收測試欄沒列，但「規則或規格」或介面說明有寫；之後由 Spec 補進驗收欄）：
//   - isMapLogBackup 接受序號為多位數的檔名                 （格式 `(-\d+)?`：序號不限一位）
//   - isMapLogBackup 拒絕帶路徑、換行、大小寫不同與格式不完整的檔名  （「錨定完整格式」「不接受 renderer 傳入的檔名或路徑」「禁止寬鬆比對」）
//   - backupFileName 以本地時間產生檔名並補零                （介面：「`base.corrupt-YYYYMMDD-HHmmss.json`（本地時間）」）
//   - backupFileName 多次衝突時依序加序號且只以檔名詢問 exists   （介面：「依序改用 `-2`、`-3`…直到不存在」；步驟 4：先確認不存在）
//   - backupFileName 對餐點庫 base 同樣適用且不會被 isMapLogBackup 接受（15a 沿用；SEC-D #1）
//   （共五個額外測試）
//
// 假設（Issue 未明確定義；見回報的「契約缺口」）：
//  - 單元測試框架為 Vitest（沿用 #10）。
//  - 測試以 `new Date(年, 月 - 1, 日, 時, 分, 秒)`（本地時間）建立輸入，所以在任何時區執行都成立；不改 process.env.TZ。
//  - `exists` 收到的參數是「檔名」（不含目錄路徑），與 `isMapLogBackup(fileName)` 同一種單位；Issue 的簽名寫 `exists: (fileName: string) => boolean`，並未說明是否含路徑。
import { expect, test } from 'vitest';
import { backupFileName, isMapLogBackup } from '../../../src/shared/backup-name';

const BASE = 'hunger-map-log';

test('isMapLogBackup 只認錨定的紀錄舊檔格式', () => {
  // AC-6：Given 檔名清單，When 呼叫 isMapLogBackup，Then 只有 hunger-map-log.corrupt-20261221-120000.json 與
  //        hunger-map-log.corrupt-20261221-120000-2.json 回傳 true；其餘（餐點庫舊檔、紀錄檔本身、格式不符、前面多字、後面多字）都回傳 false（SEC-D #1）
  const accepted = ['hunger-map-log.corrupt-20261221-120000.json', 'hunger-map-log.corrupt-20261221-120000-2.json'];
  const rejected = [
    'hunger-meals.corrupt-20261221-120000.json',
    'hunger-map-log.json',
    'hunger-map-log.corrupt-x.json',
    'xhunger-map-log.corrupt-20261221-120000.json',
    'hunger-map-log.corrupt-20261221-120000.json.bak',
  ];
  for (const name of accepted) expect(isMapLogBackup(name), `應接受：${name}`).toBe(true);
  for (const name of rejected) expect(isMapLogBackup(name), `應拒絕：${name}`).toBe(false);
});

test('紀錄舊檔檔名衝突時加序號', () => {
  // AC-7：Given exists 回報 hunger-map-log.corrupt-20261221-120000.json 已存在，When 以同一秒的時間呼叫 backupFileName('hunger-map-log', now, exists)，
  //        Then 回傳 hunger-map-log.corrupt-20261221-120000-2.json（SEC-C #1）
  const now = new Date(2026, 11, 21, 12, 0, 0);
  const exists = (fileName: string): boolean => fileName === 'hunger-map-log.corrupt-20261221-120000.json';
  expect(backupFileName(BASE, now, exists)).toBe('hunger-map-log.corrupt-20261221-120000-2.json');
});

// 額外
test('isMapLogBackup 接受序號為多位數的檔名', () => {
  expect(isMapLogBackup('hunger-map-log.corrupt-20261221-120000-10.json')).toBe(true);
  expect(isMapLogBackup('hunger-map-log.corrupt-20261221-120000-123.json')).toBe(true);
});

// 額外
test('isMapLogBackup 拒絕帶路徑、換行、大小寫不同與格式不完整的檔名', () => {
  const rejected = [
    '',
    'sub/hunger-map-log.corrupt-20261221-120000.json',
    'sub\\hunger-map-log.corrupt-20261221-120000.json',
    '../hunger-map-log.corrupt-20261221-120000.json',
    'hunger-map-log.corrupt-20261221-120000.json\n',
    'hunger-map-log.corrupt-20261221-120000.json ',
    ' hunger-map-log.corrupt-20261221-120000.json',
    'hunger-map-log.corrupt-20261221-120000.JSON',
    'Hunger-Map-Log.corrupt-20261221-120000.json',
    'hunger-map-log.corrupt-20261221-12000.json',
    'hunger-map-log.corrupt-2026122-120000.json',
    'hunger-map-log.corrupt-202612211-120000.json',
    'hunger-map-log.corrupt-20261221-1200000.json',
    'hunger-map-log.corrupt-20261221-120000-.json',
    'hunger-map-log.corrupt-20261221-120000-a.json',
    'hunger-map-log.corrupt-20261221-120000-2-3.json',
    'hunger-map-log.corrupt-20261221120000.json',
    'hunger-map-log.corrupt-.json',
    'hunger-map-log.corrupt.json',
    'hunger-map-log.corrupt-20261221-120000',
    'hunger-map-log-corrupt-20261221-120000.json',
    'hunger-map-log.old-20261221-120000.json',
    'hunger-meals.corrupt-20261221-120000-2.json',
    'hunger-settings.corrupt-20261221-120000.json',
  ];
  for (const name of rejected) expect(isMapLogBackup(name), `應拒絕：${JSON.stringify(name)}`).toBe(false);
});

// 額外
test('backupFileName 以本地時間產生檔名並補零', () => {
  const noExisting = (): boolean => false;
  expect(backupFileName(BASE, new Date(2026, 0, 2, 3, 4, 5), noExisting)).toBe('hunger-map-log.corrupt-20260102-030405.json');
  // 毫秒不進檔名；年底跨日的最後一秒
  expect(backupFileName(BASE, new Date(2026, 11, 31, 23, 59, 59, 999), noExisting)).toBe('hunger-map-log.corrupt-20261231-235959.json');
  // 午夜整點
  expect(backupFileName(BASE, new Date(2026, 11, 22, 0, 0, 0), noExisting)).toBe('hunger-map-log.corrupt-20261222-000000.json');
});

// 額外
test('backupFileName 多次衝突時依序加序號且只以檔名詢問 exists', () => {
  const now = new Date(2026, 11, 21, 12, 0, 0);
  const taken = new Set([
    'hunger-map-log.corrupt-20261221-120000.json',
    'hunger-map-log.corrupt-20261221-120000-2.json',
    'hunger-map-log.corrupt-20261221-120000-3.json',
  ]);
  const asked: string[] = [];
  const exists = (fileName: string): boolean => {
    asked.push(fileName);
    return taken.has(fileName);
  };
  expect(backupFileName(BASE, now, exists)).toBe('hunger-map-log.corrupt-20261221-120000-4.json');
  // 依序詢問：原名 → -2 → -3 → -4；詢問的都是檔名，不含目錄分隔字元
  expect(asked).toEqual([
    'hunger-map-log.corrupt-20261221-120000.json',
    'hunger-map-log.corrupt-20261221-120000-2.json',
    'hunger-map-log.corrupt-20261221-120000-3.json',
    'hunger-map-log.corrupt-20261221-120000-4.json',
  ]);
  for (const name of asked) expect(name, '詢問 exists 的參數是檔名，不含路徑').not.toMatch(/[\\/]/);
  // 產生的檔名一定符合 isMapLogBackup（10 次以上的序號也一樣）
  const many = new Set<string>();
  const existsMany = (fileName: string): boolean => many.has(fileName);
  for (let i = 0; i < 12; i++) {
    const name = backupFileName(BASE, now, existsMany);
    expect(isMapLogBackup(name), name).toBe(true);
    expect(many.has(name), `不可回傳已存在的檔名：${name}`).toBe(false);
    many.add(name);
  }
  expect(many.size).toBe(12);
});

// 額外
test('backupFileName 對餐點庫 base 同樣適用且不會被 isMapLogBackup 接受', () => {
  const now = new Date(2026, 11, 1, 8, 0, 0);
  const name = backupFileName('hunger-meals', now, () => false);
  expect(name).toBe('hunger-meals.corrupt-20261201-080000.json');
  expect(isMapLogBackup(name)).toBe(false);
  expect(backupFileName('hunger-meals', now, (fileName) => fileName === name)).toBe('hunger-meals.corrupt-20261201-080000-2.json');
});
