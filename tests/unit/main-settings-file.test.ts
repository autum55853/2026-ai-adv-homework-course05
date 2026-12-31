import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { afterEach, beforeEach, describe, expect, test } from 'vitest';
import type { FileOps } from '../../src/main/data-file';
import { createSettingsFile } from '../../src/main/settings-file';
import { serializeSettings } from '../../src/shared/settings';

let dir: string;

beforeEach(() => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'hunger-unit-'));
});

afterEach(() => {
  fs.rmSync(dir, { recursive: true, force: true });
});

const TEMP_RE = /^hunger-settings\.json\.\d+-[0-9a-f]{8}\.tmp$/;
const entries = (): string[] => fs.readdirSync(dir).sort();

// 假的檔案系統：讀檔丟指定錯誤碼（不依賴作業系統自己的錯誤碼，ops/lessons.md L-013）
function readFailing(code: string): FileOps {
  const real = fs.promises;
  return {
    readFile: async () => {
      throw Object.assign(new Error('read failed'), { code });
    },
    open: (file, flags) => real.open(file, flags),
    rename: (from, to) => real.rename(from, to),
    unlink: (file) => real.unlink(file),
  };
}

describe('讀取（契約 §2.3.2）', () => {
  test('檔案存在：回傳內容', async () => {
    const text = serializeSettings({ onboardingCompleted: true });
    fs.writeFileSync(path.join(dir, 'hunger-settings.json'), text);
    expect(await createSettingsFile(dir).read()).toEqual({ kind: 'content', text });
  });

  test('目錄裡沒有設定檔（真實檔案系統）：missing', async () => {
    expect(await createSettingsFile(dir).read()).toEqual({ kind: 'missing' });
  });

  test('讀檔錯誤碼是 ENOENT：missing；其他錯誤碼（例如被鎖住、位置是資料夾）：error', async () => {
    expect(await createSettingsFile(dir, readFailing('ENOENT')).read()).toEqual({ kind: 'missing' });
    expect(await createSettingsFile(dir, readFailing('EISDIR')).read()).toEqual({ kind: 'error' });
    expect(await createSettingsFile(dir, readFailing('EBUSY')).read()).toEqual({ kind: 'error' });
  });
});

describe('寫入（契約 §2.6：原子寫入、暫存檔命名）', () => {
  test('寫入後固定檔名的檔案是完整內容，沒有暫存檔殘留；原檔損毀時直接覆寫成合法內容', async () => {
    fs.writeFileSync(path.join(dir, 'hunger-settings.json'), '{"onboardingCompleted": tru');
    const text = serializeSettings({ onboardingCompleted: true });
    await createSettingsFile(dir).write(text);
    expect(entries()).toEqual(['hunger-settings.json']);
    expect(fs.readFileSync(path.join(dir, 'hunger-settings.json'), 'utf8')).toBe(text);
  });

  test('暫存檔名是 <正式檔名>.<pid>-<8 位十六進位>.tmp，建立在同一個目錄', async () => {
    const seen: string[] = [];
    const real = fs.promises;
    const ops: FileOps = {
      readFile: (file, encoding) => real.readFile(file, encoding),
      open: async (file, flags) => {
        seen.push(path.basename(file));
        expect(path.dirname(file)).toBe(dir);
        return real.open(file, flags);
      },
      rename: (from, to) => real.rename(from, to),
      unlink: (file) => real.unlink(file),
    };
    await createSettingsFile(dir, ops).write('{}');
    expect(seen).toHaveLength(1);
    expect(seen[0]).toMatch(TEMP_RE);
  });

  test('rename 失敗：刪除暫存檔、保留原檔、把錯誤丟出去', async () => {
    const original = serializeSettings({ onboardingCompleted: false });
    fs.writeFileSync(path.join(dir, 'hunger-settings.json'), original);
    const real = fs.promises;
    const ops: FileOps = {
      readFile: (file, encoding) => real.readFile(file, encoding),
      open: (file, flags) => real.open(file, flags),
      rename: async () => {
        throw new Error('rename failed');
      },
      unlink: (file) => real.unlink(file),
    };
    await expect(createSettingsFile(dir, ops).write(serializeSettings({ onboardingCompleted: true }))).rejects.toThrow('rename failed');
    expect(entries()).toEqual(['hunger-settings.json']);
    expect(fs.readFileSync(path.join(dir, 'hunger-settings.json'), 'utf8')).toBe(original);
  });
});
