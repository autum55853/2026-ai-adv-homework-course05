import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { afterEach, beforeEach, describe, expect, test } from 'vitest';
import { createMealsFile } from '../../src/main/meals-file';
import type { FileOps } from '../../src/main/meals-file';

let dir: string;

beforeEach(() => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'hunger-unit-'));
});

afterEach(() => {
  fs.rmSync(dir, { recursive: true, force: true });
});

const TEMP_RE = /^hunger-meals\.json\.\d+-[0-9a-f]{8}\.tmp$/;
const entries = (): string[] => fs.readdirSync(dir).sort();

// 真實檔案系統，但可以指定某個操作失敗
function failing(which: 'rename' | 'writeFile' | 'sync' | 'close'): FileOps {
  const real = fs.promises;
  return {
    readFile: (file, encoding) => real.readFile(file, encoding),
    unlink: (file) => real.unlink(file),
    rename: async (from, to) => {
      if (which === 'rename') throw Object.assign(new Error('rename failed'), { code: 'EPERM' });
      await real.rename(from, to);
    },
    open: async (file, flags) => {
      const handle = await real.open(file, flags);
      return {
        writeFile: async (data, encoding) => {
          if (which === 'writeFile') throw new Error('write failed');
          await handle.writeFile(data, encoding);
        },
        sync: async () => {
          if (which === 'sync') throw new Error('sync failed');
          await handle.sync();
        },
        close: async () => {
          await handle.close();
          if (which === 'close') throw new Error('close failed');
        },
      };
    },
  };
}

describe('read', () => {
  test('檔案存在：回傳內容', async () => {
    fs.writeFileSync(path.join(dir, 'hunger-meals.json'), '內容', 'utf8');
    expect(await createMealsFile(dir).read()).toEqual({ kind: 'content', text: '內容' });
  });

  test('只有 ENOENT 算不存在', async () => {
    expect(await createMealsFile(dir).read()).toEqual({ kind: 'missing' });
  });

  test('位置是資料夾（EISDIR）：error，不是不存在', async () => {
    fs.mkdirSync(path.join(dir, 'hunger-meals.json'));
    expect(await createMealsFile(dir).read()).toEqual({ kind: 'error' });
  });

  test('目錄本身不存在以外的錯誤（ENOTDIR）：error', async () => {
    // 不依賴作業系統：把檔案當資料夾時 Linux 回 ENOTDIR、Windows 回 ENOENT，所以直接注入錯誤碼
    const ops: FileOps = {
      ...failing('rename'),
      readFile: () => Promise.reject(Object.assign(new Error('not a directory'), { code: 'ENOTDIR' })),
    };
    expect(await createMealsFile(dir, ops).read()).toEqual({ kind: 'error' });
  });

  test('沒有 code 的錯誤也不當成不存在', async () => {
    const ops: FileOps = { ...failing('rename'), readFile: () => Promise.reject(new Error('boom')) };
    expect(await createMealsFile(dir, ops).read()).toEqual({ kind: 'error' });
    const nothing: FileOps = { ...failing('rename'), readFile: () => Promise.reject(null) };
    expect(await createMealsFile(dir, nothing).read()).toEqual({ kind: 'error' });
  });
});

describe('write（原子寫入，契約 §2.6）', () => {
  test('寫出完整內容，目錄中只有正式檔，沒有暫存檔殘留', async () => {
    const file = createMealsFile(dir);
    await file.write('第一版\n');
    await file.write('第二版\n');
    expect(entries()).toEqual(['hunger-meals.json']);
    expect(fs.readFileSync(path.join(dir, 'hunger-meals.json'), 'utf8')).toBe('第二版\n');
  });

  test('暫存檔名為「正式檔名.pid-8 位小寫十六進位.tmp」，建立在同一個目錄', async () => {
    let seen = '';
    const real = failing('close');
    const ops: FileOps = {
      ...real,
      open: (file, flags) => {
        seen = path.basename(file);
        expect(path.dirname(file)).toBe(dir);
        return failing('rename').open(file, flags);
      },
    };
    await createMealsFile(dir, ops).write('x');
    expect(seen).toMatch(TEMP_RE);
    expect(seen.startsWith(`hunger-meals.json.${process.pid}-`)).toBe(true);
  });

  test('可指定 pid 與亂數後綴（測試用）', async () => {
    let seen = '';
    const ops: FileOps = {
      ...failing('close'),
      open: (file, flags) => {
        seen = path.basename(file);
        return failing('rename').open(file, flags);
      },
    };
    await createMealsFile(dir, ops, { pid: 12345, randomSuffix: () => '9f3a0c1d' }).write('x');
    expect(seen).toBe('hunger-meals.json.12345-9f3a0c1d.tmp');
  });

  test('預設的亂數後綴符合 8 位小寫十六進位', async () => {
    const names = new Set<string>();
    const ops: FileOps = {
      ...failing('close'),
      open: (file, flags) => {
        names.add(path.basename(file));
        return failing('rename').open(file, flags);
      },
    };
    const file = createMealsFile(dir, ops);
    for (let i = 0; i < 5; i += 1) await file.write('x');
    for (const name of names) expect(name).toMatch(TEMP_RE);
  });

  test.each(['rename', 'writeFile', 'sync', 'close'] as const)('%s 失敗：丟出錯誤、刪除暫存檔、保留原檔', async (which) => {
    fs.writeFileSync(path.join(dir, 'hunger-meals.json'), '原本的內容', 'utf8');
    await expect(createMealsFile(dir, failing(which)).write('新的內容')).rejects.toThrow();
    expect(entries()).toEqual(['hunger-meals.json']);
    expect(fs.readFileSync(path.join(dir, 'hunger-meals.json'), 'utf8')).toBe('原本的內容');
  });

  test('刪除暫存檔也失敗時，仍丟出原本的錯誤', async () => {
    const ops: FileOps = { ...failing('rename'), unlink: () => Promise.reject(new Error('unlink failed')) };
    await expect(createMealsFile(dir, ops).write('x')).rejects.toThrow('rename failed');
  });

  test('暫存檔名已被占用：不覆蓋、不刪別人的檔案，直接失敗', async () => {
    const taken = path.join(dir, 'hunger-meals.json.1-aaaaaaaa.tmp');
    fs.writeFileSync(taken, '別人的檔案');
    const file = createMealsFile(dir, fs.promises, { pid: 1, randomSuffix: () => 'aaaaaaaa' });
    await expect(file.write('x')).rejects.toThrow();
    expect(fs.readFileSync(taken, 'utf8')).toBe('別人的檔案');
  });

  test('正式檔位置是資料夾時：rename 失敗、資料夾與內容不變、不留暫存檔', async () => {
    const folder = path.join(dir, 'hunger-meals.json');
    fs.mkdirSync(folder);
    fs.writeFileSync(path.join(folder, 'keep.txt'), 'keep');
    await expect(createMealsFile(dir).write('x')).rejects.toThrow();
    expect(fs.statSync(folder).isDirectory()).toBe(true);
    expect(fs.readdirSync(folder)).toEqual(['keep.txt']);
    expect(entries()).toEqual(['hunger-meals.json']);
  });
});
