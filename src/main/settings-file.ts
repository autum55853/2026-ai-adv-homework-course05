import * as nodeFs from 'node:fs/promises';
import type { SettingsFilePort } from '../shared/meal-service';
import { SETTINGS_FILE_NAME } from '../shared/settings';
import { createDataFile } from './data-file';
import type { DataFileOptions, FileOps } from './data-file';

// 設定檔 hunger-settings.json 的讀寫（契約 §2.3）。讀取、原子寫入與暫存檔命名見 data-file.ts。
export function createSettingsFile(directory: string, ops: FileOps = nodeFs, options: DataFileOptions = {}): SettingsFilePort {
  return createDataFile(directory, SETTINGS_FILE_NAME, ops, options);
}
