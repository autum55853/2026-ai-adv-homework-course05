// 餐點庫服務：main process 對 IPC 的處理邏輯（契約 §3.1、§3.3 A1／B1／B5，Issue #12「本機保存」、#21「首次使用引導」）。
// 檔案讀寫透過 TextFilePort 注入，這裡不碰檔案系統，也不碰 Electron；main 只負責接上真實的檔案實作與 IPC。
import type { ApiResult, Meal, MealsState } from './hunger-api';
import { isSameName, normalizeName } from './meal-name';
import { nameProblem, parseMealsFile, parsePeriods, serializeMeals } from './meals';
import type { Period } from './period';
import { parseSettings, serializeSettings } from './settings';

// 讀檔結果：只有 ENOENT 算「檔案不存在」，其他任何讀檔錯誤都是 'error'（SEC-D #6）。
export type ReadOutcome = { kind: 'content'; text: string } | { kind: 'missing' } | { kind: 'error' };

// 一個資料檔（餐點庫或設定檔）的讀寫埠。
export interface TextFilePort {
  // 不丟例外，任何錯誤都以 ReadOutcome 回報
  read(): Promise<ReadOutcome>;
  // 原子寫入整份內容；失敗時丟例外，且原檔不被破壞、不留暫存檔
  write(content: string): Promise<void>;
}
export type MealsFilePort = TextFilePort;
export type SettingsFilePort = TextFilePort;

export interface MealServiceDeps {
  file: MealsFilePort;
  settings: SettingsFilePort;
  newId(): string;
  // 目前時間，已依契約 §2.1.5 格式化
  now(): string;
}

export interface MealService {
  getInitialState(): Promise<ApiResult<{ meals: MealsState; onboardingCompleted: boolean }>>;
  addMeal(args: unknown): Promise<ApiResult<{ meal: Meal }>>;
  editMeal(args: unknown): Promise<ApiResult<{ meal: Meal }>>;
  updateMealPeriods(args: unknown): Promise<ApiResult<{ meal: Meal }>>;
  deleteMeal(args: unknown): Promise<ApiResult>;
  completeOnboarding(args: unknown): Promise<ApiResult>;
  // 等目前排隊與進行中的寫入都完成（含等待期間又排進來的）；不丟例外。main 在 App 結束前呼叫，避免關閉時遺失寫入（L-023）。
  whenIdle(): Promise<void>;
}

// 記憶體中的餐點庫狀態。讀取失敗（missing、unreadable）時，main 拒絕所有寫入餐點庫與設定檔的 IPC（Issue #12、#21、契約 §3.1.4、§2.3.4）。
type Loaded = MealsState;

interface Startup {
  library: Loaded;
  // 首次使用引導是否已完成：只看設定檔，讀不到或損毀一律視為未完成（契約 §2.3.2）
  onboardingCompleted: boolean;
  // 第一次使用：餐點庫檔不存在、以空餐點庫開啟，檔案尚未建立
  fileMissing: boolean;
}

// 是否為第一次使用，只依「引導是否已完成」的紀錄判斷（PRD §7「資料安全」，Amber 2026-12-21 推翻 Spec 裁決 Q4）：
// 餐點庫檔不存在（ENOENT）時，引導未完成 → 第一次使用，以空餐點庫開啟；引導已完成 → 算讀不到（missing）。
// 其他讀檔錯誤不論引導狀態都是 unreadable，不可當成第一次使用（SEC-D #6）。
async function load(deps: MealServiceDeps): Promise<Startup> {
  const [mealsOutcome, settingsOutcome] = await Promise.all([deps.file.read(), deps.settings.read()]);
  const onboardingCompleted =
    settingsOutcome.kind === 'content' && parseSettings(settingsOutcome.text)?.onboardingCompleted === true;
  if (mealsOutcome.kind === 'missing') {
    return onboardingCompleted
      ? { library: { status: 'missing' }, onboardingCompleted, fileMissing: false }
      : { library: { status: 'ok', meals: [] }, onboardingCompleted, fileMissing: true };
  }
  if (mealsOutcome.kind === 'error') return { library: { status: 'unreadable' }, onboardingCompleted, fileMissing: false };
  const meals = parseMealsFile(mealsOutcome.text);
  return {
    library: meals === null ? { status: 'unreadable' } : { status: 'ok', meals },
    onboardingCompleted,
    fileMissing: false,
  };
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

interface PeriodsInput {
  id: string;
  periods: Period[];
}

// 只收餐點 id 與時段 id 陣列（SEC-D #10）：前兩個參數必須合規，第 3 個以後的參數一律忽略、不看內容，所以名稱無從夾帶。
function parsePeriodsArgs(args: unknown): PeriodsInput | null {
  if (!Array.isArray(args) || args.length < 2) return null;
  const [id, rawPeriods] = args as unknown[];
  if (typeof id !== 'string') return null;
  const periods = parsePeriods(rawPeriods);
  return periods === null ? null : { id, periods };
}

export function createMealService(deps: MealServiceDeps): MealService {
  let onboardingCompleted = false;
  let fileMissing = false;
  // 啟動時讀一次；之後的狀態只在寫入成功後才更新（SEC-C #3）。onboardingCompleted、fileMissing 在這裡一起設定，
  // 所有讀取它們的地方都先 await state。
  let state: Promise<Loaded> = load(deps).then((startup) => {
    onboardingCompleted = startup.onboardingCompleted;
    fileMissing = startup.fileMissing;
    return startup.library;
  });
  // 寫入一個接一個進行，避免兩個寫入同時讀到同一份狀態而互相覆蓋。
  let queue: Promise<unknown> = Promise.resolve();

  function enqueue<T>(task: () => Promise<T>): Promise<T> {
    const run = queue.then(task);
    queue = run.catch(() => undefined);
    return run;
  }

  return {
    async whenIdle() {
      // queue 只會因新的寫入排進來而換成另一個 promise；換了就再等，直到穩定
      let waited: Promise<unknown>;
      do {
        waited = queue;
        await waited;
      } while (waited !== queue);
    },

    async getInitialState() {
      const current = await state;
      return { ok: true, meals: current, onboardingCompleted };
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
        fileMissing = false;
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

    // B3：只更新既有餐點的時段（#18 撞名流程的「儲存時段」）。順序同 editMeal：locked → invalid-input → not-found；
    // 沒有名稱可比對，所以不會有 duplicate-name。名稱、id、建立時間與陣列位置都不變（契約 §2.2.3）。
    updateMealPeriods(args) {
      return enqueue(async (): Promise<ApiResult<{ meal: Meal }>> => {
        const current = await state;
        if (current.status !== 'ok') return { ok: false, error: 'locked' };
        const input = parsePeriodsArgs(args);
        if (input === null) return { ok: false, error: 'invalid-input' };
        const target = current.meals.find((meal) => meal.id === input.id);
        if (target === undefined) return { ok: false, error: 'not-found' };
        const updated: Meal = { ...target, periods: input.periods };
        const meals = current.meals.map((meal) => (meal.id === target.id ? updated : meal));
        try {
          await deps.file.write(serializeMeals(meals));
        } catch {
          return { ok: false, error: 'write-failed' };
        }
        state = Promise.resolve({ status: 'ok', meals });
        return { ok: true, meal: updated };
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

    // B5：記錄引導已完成（契約 §2.3.3）。沒有參數；已經是完成狀態時不重寫（設定檔合法才會是完成狀態）。
    // 第一次使用時餐點庫檔還不存在，完成引導的同時建立空的餐點庫檔：否則使用者略過引導後直接關閉，
    // 下次開啟會是「引導已完成、餐點庫檔不存在」，被當成讀不到（驗收測試 AC-4、AC-11 重開後都要看到主畫面）。
    // 先建立餐點庫檔再寫設定檔：中途失敗時最多是引導再顯示一次，不會變成「已完成卻沒有餐點庫」。
    completeOnboarding(args) {
      return enqueue(async (): Promise<ApiResult> => {
        const current = await state;
        if (current.status !== 'ok') return { ok: false, error: 'locked' };
        if (!Array.isArray(args) || args.length !== 0) return { ok: false, error: 'invalid-input' };
        if (onboardingCompleted) return { ok: true };
        try {
          if (fileMissing) {
            await deps.file.write(serializeMeals(current.meals));
            fileMissing = false;
          }
          await deps.settings.write(serializeSettings({ onboardingCompleted: true }));
        } catch {
          return { ok: false, error: 'write-failed' };
        }
        onboardingCompleted = true;
        return { ok: true };
      });
    },
  };
}
