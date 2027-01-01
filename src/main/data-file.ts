import { randomBytes } from 'node:crypto';
import * as nodeFs from 'node:fs/promises';
import { join } from 'node:path';
import type { TextFilePort } from '../shared/meal-service';

// 這個模組只用到的檔案系統操作；測試可換成假的實作來製造 rename 失敗等情境。
export interface FileOps {
  readFile(path: string, encoding: 'utf8'): Promise<string>;
  open(path: string, flags: 'wx'): Promise<{ writeFile(data: string, encoding: 'utf8'): Promise<void>; sync(): Promise<void>; close(): Promise<void> }>;
  rename(from: string, to: string): Promise<void>;
  unlink(path: string): Promise<void>;
}

export interface DataFileOptions {
  pid?: number;
  // 8 個小寫十六進位字元
  randomSuffix?: () => string;
}

// userData 根目錄下一個固定檔名資料檔（hunger-meals.json、hunger-settings.json）的讀寫（契約 §2.1.1、§2.6）。
// 資料夾由呼叫端（app.getPath('userData')）給，檔名由 main 固定，任何 IPC 都不接受路徑或檔名參數。
export function createDataFile(
  directory: string,
  fileName: string,
  ops: FileOps = nodeFs,
  options: DataFileOptions = {},
): TextFilePort {
  const finalPath = join(directory, fileName);
  const pid = options.pid ?? process.pid;
  const randomSuffix = options.randomSuffix ?? (() => randomBytes(4).toString('hex'));

  return {
    async read() {
      try {
        return { kind: 'content', text: await ops.readFile(finalPath, 'utf8') };
      } catch (error) {
        // 只有讀檔錯誤碼是 ENOENT 才算「檔案不存在」；不用 existsSync，也不接住所有錯誤當成不存在（SEC-D #6）
        const code = (error as NodeJS.ErrnoException | null)?.code;
        return code === 'ENOENT' ? { kind: 'missing' } : { kind: 'error' };
      }
    },

    // 原子寫入（契約 §2.6）：同一目錄寫暫存檔 → fsync → rename 取代正式檔。
    // 暫存檔名：<正式檔名>.<程序 pid>-<8 位小寫十六進位>.tmp。任何一步失敗都刪除暫存檔、保留原檔，再把錯誤丟出去。
    async write(content) {
      const tempPath = join(directory, `${fileName}.${pid}-${randomSuffix()}.tmp`);
      // 'wx'：暫存檔已存在就失敗，不會覆蓋別人的檔案
      const handle = await ops.open(tempPath, 'wx');
      try {
        try {
          await handle.writeFile(content, 'utf8');
          await handle.sync();
        } finally {
          await handle.close();
        }
        await ops.rename(tempPath, finalPath);
      } catch (error) {
        await ops.unlink(tempPath).catch(() => undefined);
        throw error;
      }
    },
  };
}
