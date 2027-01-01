import * as nodeFs from 'node:fs/promises';
import { MEALS_FILE_NAME } from '../shared/meals';
import type { MealsFilePort } from '../shared/meal-service';
import { createDataFile } from './data-file';
import type { DataFileOptions, FileOps } from './data-file';

export type { FileOps };
export type MealsFileOptions = DataFileOptions;

// 餐點庫檔 hunger-meals.json 的讀寫。讀取、原子寫入與暫存檔命名見 data-file.ts（契約 §2.1.1、§2.6）。
export function createMealsFile(directory: string, ops: FileOps = nodeFs, options: MealsFileOptions = {}): MealsFilePort {
  return createDataFile(directory, MEALS_FILE_NAME, ops, options);
}
