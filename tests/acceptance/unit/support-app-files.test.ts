// QA 共用 helper 自測：tests/acceptance/e2e/support/hunger-app.ts 的 appFiles()（契約 §2.7、v3.8 §2.7.3，followups Q-32）
// 證明 AppFiles.unexpected 只收「以 hunger- 開頭、但不屬正式檔／舊檔／暫存檔」的項目；合法檔名不會誤判。
// 這是 helper 的自測，不對應任何 Issue 的驗收測試；用真實的暫存目錄，不需要啟動 Electron。
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { afterEach, beforeEach, describe, expect, test } from 'vitest';
import { appFiles } from '../e2e/support/hunger-app';

let dir: string;

beforeEach(() => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'hunger-appfiles-'));
});

afterEach(() => {
  fs.rmSync(dir, { recursive: true, force: true });
});

function touch(...names: string[]): void {
  for (const name of names) fs.writeFileSync(path.join(dir, name), '');
}

describe('appFiles().unexpected（契約 §2.7.3 v3.8 非預期檔案）', () => {
  test('hunger-foo.tmp、命名錯誤的 hunger-meals.json.tmp 都落入 unexpected，也在 all 內', () => {
    touch('hunger-foo.tmp', 'hunger-meals.json.tmp');
    const files = appFiles(dir);
    expect(files.unexpected).toEqual(['hunger-foo.tmp', 'hunger-meals.json.tmp']);
    expect(files.all).toEqual(['hunger-foo.tmp', 'hunger-meals.json.tmp']);
    expect(files.tempResidue).toEqual([]);
    expect(files.formal).toEqual([]);
    expect(files.backups).toEqual([]);
  });

  test('其他命名錯誤的暫存檔與舊檔變體一律落入 unexpected', () => {
    const wrong = [
      'hunger-meals.json.12345-9F3A0C1D.tmp', // 大寫十六進位
      'hunger-meals.json.12345-9f3a0c1.tmp', // 亂數只有 7 碼
      'hunger-meals.json.abc-9f3a0c1d.tmp', // pid 非數字
      'hunger-other.json.12345-9f3a0c1d.tmp', // 不是三個正式檔之一
      'hunger-meals.json.12345-9f3a0c1d.tmp.bak', // 多餘副檔名（錨定比對）
      'hunger-meals.corrupt-20261229-1.json', // 日期格式錯誤
      'hunger-meals.json.bak',
      'hunger-',
    ];
    touch(...wrong);
    expect(appFiles(dir).unexpected).toEqual([...wrong].sort());
  });

  test('資料夾形式的 hunger- 項目也算非預期', () => {
    fs.mkdirSync(path.join(dir, 'hunger-meals.json.12345-9f3a0c1d.tmp.d'));
    expect(appFiles(dir).unexpected).toEqual(['hunger-meals.json.12345-9f3a0c1d.tmp.d']);
  });

  test('正式檔、舊檔、暫存檔不會落入 unexpected，仍分別歸入 formal／backups／tempResidue 與 all', () => {
    const formal = ['hunger-map-log.json', 'hunger-meals.json', 'hunger-settings.json'];
    const backups = ['hunger-map-log.corrupt-20261229-101500.json', 'hunger-meals.corrupt-20261229-101500-2.json'];
    const temps = [
      'hunger-map-log.json.1-00000000.tmp',
      'hunger-meals.json.12345-9f3a0c1d.tmp',
      'hunger-settings.json.4294967295-abcdef01.tmp',
    ];
    touch(...formal, ...backups, ...temps);
    const files = appFiles(dir);
    expect(files.unexpected).toEqual([]);
    expect(files.formal).toEqual(formal);
    expect(files.backups).toEqual([...backups].sort());
    expect(files.tempResidue).toEqual([...temps].sort());
    expect(files.all).toEqual([...formal, ...backups, ...temps].sort());
  });

  test('非 hunger- 開頭的項目（Chromium 的 Cache、Preferences 等）不列入任何欄位（§2.7.4）', () => {
    fs.mkdirSync(path.join(dir, 'Cache'));
    touch('Preferences', 'foo.tmp', 'meals.json.12345-9f3a0c1d.tmp');
    expect(appFiles(dir)).toEqual({ all: [], formal: [], backups: [], tempResidue: [], unexpected: [] });
  });

  test('混合情境：unexpected 只含非預期項目，all 為其餘欄位的聯集並已排序', () => {
    touch('hunger-meals.json', 'hunger-meals.json.12345-9f3a0c1d.tmp', 'hunger-meals.json.tmp', 'Preferences');
    const files = appFiles(dir);
    expect(files.unexpected).toEqual(['hunger-meals.json.tmp']);
    expect(files.all).toEqual(['hunger-meals.json', 'hunger-meals.json.12345-9f3a0c1d.tmp', 'hunger-meals.json.tmp']);
  });
});
