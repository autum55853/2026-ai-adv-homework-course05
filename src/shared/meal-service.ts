// 餐點庫服務：main process 對 IPC 的處理邏輯（契約 §3.1、§3.3 A1／B1，Issue #12「本機保存」）。
// 檔案讀寫透過 MealsFilePort 注入，這裡不碰檔案系統，也不碰 Electron；main 只負責接上真實的檔案實作與 IPC。
import type { ApiResult, Meal, MealsState } from './hunger-api';
import { isSameName, normalizeName } from './meal-name';
import { nameProblem, parseMealsFile, parsePeriods, serializeMeals } from './meals';
import type { Period } from './period';

// 讀檔結果：只有 ENOENT 算「檔案不存在」，其他任何讀檔錯誤都是 'error'（SEC-D #6）。
export type ReadOutcome = { kind: 'content'; text: string } | { kind: 'missing' } | { kind: 'error' };

export interface MealsFilePort {
  // 不丟例外，任何錯誤都以 ReadOutcome 回報
  read(): Promise<ReadOutcome>;
  // 原子寫入整份內容；失敗時丟例外，且原檔不被破壞、不留暫存檔
  write(content: string): Promise<void>;
}

export interface MealServiceDeps {
  file: MealsFilePort;
  newId(): string;
  // 目前時間，已依契約 §2.1.5 格式化
  now(): string;
}

export interface MealService {
  getInitialState(): Promise<ApiResult<{ meals: MealsState }>>;
  addMeal(args: unknown): Promise<ApiResult<{ meal: Meal }>>;
  editMeal(args: unknown): Promise<ApiResult<{ meal: Meal }>>;
  deleteMeal(args: unknown): Promise<ApiResult>;
}

// 記憶體中的餐點庫狀態。讀取失敗（unreadable）時，main 拒絕所有寫入餐點庫的 IPC（Issue #12、契約 §3.1.4）。
type Loaded = { status: 'ok'; meals: Meal[] } | { status: 'unreadable' };

async function load(file: MealsFilePort): Promise<Loaded> {
  const outcome = await file.read();
  // 檔案不存在：本 Issue 尚無「首次使用引導」紀錄（屬 #21），一律以空餐點庫開啟
  if (outcome.kind === 'missing') return { status: 'ok', meals: [] };
  if (outcome.kind === 'error') return { status: 'unreadable' };
  const meals = parseMealsFile(outcome.text);
  return meals === null ? { status: 'unreadable' } : { status: 'ok', meals };
}

interface AddInput {
  name: string;
  periods: Period[];
}

// 參數只有名稱字串與時段 id 陣列；個數、型別、名稱規則、時段值任一不合就是 null。
function parseAddArgs(args: unknown): AddInput | null {
  if (!Array.isArray(args) || args.length !== 2) return null;
  const [rawName, rawPeriods] = args as unknown[];
  if (typeof rawName !== 'string' || nameProblem(rawName) !== null) return null;
  const periods = parsePeriods(rawPeriods);
  return periods === null ? null : { name: normalizeName(rawName), periods };
}

interface EditInput extends AddInput {
  id: string;
}

// 參數只有餐點 id、名稱字串與時段 id 陣列；個數、型別、名稱規則、時段值任一不合就是 null。
function parseEditArgs(args: unknown): EditInput | null {
  if (!Array.isArray(args) || args.length !== 3) return null;
  const [rawId, rawName, rawPeriods] = args as unknown[];
  if (typeof rawId !== 'string') return null;
  const input = parseAddArgs([rawName, rawPeriods]);
  return input === null ? null : { id: rawId, ...input };
}

export function createMealService(deps: MealServiceDeps): MealService {
  // 啟動時讀一次；之後的狀態只在寫入成功後才更新（SEC-C #3）。
  let state: Promise<Loaded> = load(deps.file);
  // 寫入一個接一個進行，避免兩個新增同時讀到同一份狀態而互相覆蓋。
  let queue: Promise<unknown> = Promise.resolve();

  function enqueue<T>(task: () => Promise<T>): Promise<T> {
    const run = queue.then(task);
    queue = run.catch(() => undefined);
    return run;
  }

  return {
    async getInitialState() {
      const current = await state;
      return { ok: true, meals: current };
    },

    addMeal(args) {
      return enqueue(async (): Promise<ApiResult<{ meal: Meal }>> => {
        const current = await state;
        // locked 最優先：讀取失敗狀態下不解析參數、不做名稱比對（契約 §3.1.2）
        if (current.status !== 'ok') return { ok: false, error: 'locked' };
        const input = parseAddArgs(args);
        if (input === null) return { ok: false, error: 'invalid-input' };
        if (current.meals.some((meal) => isSameName(meal.name, input.name))) {
          return { ok: false, error: 'duplicate-name' };
        }
        const meal: Meal = { id: deps.newId(), name: input.name, periods: input.periods, createdAt: deps.now() };
        const meals = [...current.meals, meal];
        try {
          await deps.file.write(serializeMeals(meals));
        } catch {
          return { ok: false, error: 'write-failed' };
        }
        state = Promise.resolve({ status: 'ok', meals });
        return { ok: true, meal };
      });
    },

    editMeal(args) {
      return enqueue(async (): Promise<ApiResult<{ meal: Meal }>> => {
        const current = await state;
        // locked 最優先（同 addMeal）；之後依序是參數檢查、找不到 id、同名
        if (current.status !== 'ok') return { ok: false, error: 'locked' };
        const input = parseEditArgs(args);
        if (input === null) return { ok: false, error: 'invalid-input' };
        const target = current.meals.find((meal) => meal.id === input.id);
        if (target === undefined) return { ok: false, error: 'not-found' };
        // 同名比對排除正在編輯的這一筆自己，只改自己的大小寫或全形寫法不算撞名
        if (current.meals.some((meal) => meal.id !== target.id && isSameName(meal.name, input.name))) {
          return { ok: false, error: 'duplicate-name' };
        }
        // id 與建立時間不變，陣列位置不變（建立順序，契約 §2.2.3）
        const edited: Meal = { ...target, name: input.name, periods: input.periods };
        const meals = current.meals.map((meal) => (meal.id === target.id ? edited : meal));
        try {
          await deps.file.write(serializeMeals(meals));
        } catch {
          return { ok: false, error: 'write-failed' };
        }
        state = Promise.resolve({ status: 'ok', meals });
        return { ok: true, meal: edited };
      });
    },

    // 參數只有餐點 id（契約 §3.3 B4）。順序：locked → invalid-input（個數或型別不對）→ not-found（契約 §3.1.2）。
    deleteMeal(args) {
      return enqueue(async (): Promise<ApiResult> => {
        const current = await state;
        if (current.status !== 'ok') return { ok: false, error: 'locked' };
        if (!Array.isArray(args) || args.length !== 1 || typeof args[0] !== 'string') return { ok: false, error: 'invalid-input' };
        const id = args[0];
        if (!current.meals.some((meal) => meal.id === id)) return { ok: false, error: 'not-found' };
        const meals = current.meals.filter((meal) => meal.id !== id);
        try {
          await deps.file.write(serializeMeals(meals));
        } catch {
          return { ok: false, error: 'write-failed' };
        }
        state = Promise.resolve({ status: 'ok', meals });
        return { ok: true };
      });
    },
  };
}
