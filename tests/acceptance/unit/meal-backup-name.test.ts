// QA 驗收測試：Issue #25 AC-6（一條 unit）
// 依據：Issue #25「驗收條件」AC-6、「驗收測試介面」：沿用 #24 建立的 src/shared/backup-name.ts 的
//   backupFileName(base: string, now: Date, exists: (fileName: string) => boolean): string
// 本 Issue 以 base = 'hunger-meals' 驗收序號規則（SEC-C #1：不可覆蓋先前的備份）。
//
// 假設（Issue 未明確定義；見回報的「契約缺口」）：
//  - 單元測試框架為 Vitest（沿用 #10、#24）。
//  - 以 `new Date(年, 月 - 1, 日, 時, 分, 秒)`（本地時間）建立輸入，所以在任何時區執行都成立；不改 process.env.TZ。
//  - `exists` 收到的是「檔名」（不含目錄），與 #24 的測試相同。
//  - 「原有備份內容不變」：backupFileName 是純函式，不碰檔案；這裡用真實暫存資料夾與 fs.existsSync 當 exists，
//    呼叫後確認原備份的位元組沒變、回傳的名稱在資料夾裡不存在（不會覆蓋）。
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { expect, test } from 'vitest';
import { backupFileName } from '../../../src/shared/backup-name';

test('餐點庫備份檔名衝突時加序號', () => {
  // AC-6：Given 已有 hunger-meals.corrupt-20261219-120000.json，When 以同一秒的時間呼叫 backupFileName('hunger-meals', now, exists)，
  //        Then 回傳 hunger-meals.corrupt-20261219-120000-2.json，原有備份內容不變
  const existingName = 'hunger-meals.corrupt-20261219-120000.json';
  const existingContent = Buffer.from('先前備份的舊餐點庫：不是合法 JSON，也不可被覆蓋', 'utf8');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'hunger-unit-'));
  try {
    fs.writeFileSync(path.join(dir, existingName), existingContent);
    const now = new Date(2026, 11, 19, 12, 0, 0);
    const exists = (fileName: string): boolean => fs.existsSync(path.join(dir, fileName));

    const next = backupFileName('hunger-meals', now, exists);

    expect(next).toBe('hunger-meals.corrupt-20261219-120000-2.json');
    expect(fs.existsSync(path.join(dir, next)), '回傳的名稱在資料夾裡必須是不存在的（不會覆蓋任何檔案）').toBe(false);
    expect(fs.readFileSync(path.join(dir, existingName)).toString('hex'), '原有備份內容不變').toBe(existingContent.toString('hex'));
    expect(fs.readdirSync(dir), 'backupFileName 不新增、不刪除任何檔案').toEqual([existingName]);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
