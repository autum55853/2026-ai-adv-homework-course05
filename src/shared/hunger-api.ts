// renderer 與 main 之間的資料形狀（契約 §3）。preload 只暴露這裡列出的方法，
// 每個方法背後都是 ipcRenderer.invoke 對 ipcMain.handle（契約 §5.11）。
import type { Period } from './period';

// 餐點物件形狀（契約 §2.2.2、§3.1.3）。
export interface Meal {
  id: string;
  name: string;
  periods: Period[];
  createdAt: string;
}

// 錯誤代碼（契約 §3.1.2）；目前用到前五個，其餘（open-failed）由各自的 Issue 加入。
export type ApiError = 'invalid-input' | 'duplicate-name' | 'not-found' | 'write-failed' | 'locked';

// 不以 reject 表示業務失敗：成功 resolve { ok: true, ... }，失敗 resolve { ok: false, error }。
export type ApiResult<T extends object = object> = ({ ok: true } & T) | { ok: false; error: ApiError };

// 餐點庫的讀取結果（契約 §3.3 A1）。missing＝「引導已完成但餐點庫檔不存在」（#21 判斷、畫面屬 #26）；
// 引導尚未完成時檔案不存在視為第一次使用，回 ok 與空陣列。missing、unreadable 都是讀取失敗狀態，main 拒絕所有寫入。
export type MealsState = { status: 'ok'; meals: Meal[] } | { status: 'missing' } | { status: 'unreadable' };

export interface HungerApi {
  // A1：meals 與 onboardingCompleted（#21）；mapLogPaused（#24）之後補欄位。
  getInitialState(): Promise<ApiResult<{ meals: MealsState; onboardingCompleted: boolean }>>;
  // B1：名稱字串與時段 id 陣列。
  addMeal(name: string, periods: Period[]): Promise<ApiResult<{ meal: Meal }>>;
  // B2：餐點 id、名稱字串與時段 id 陣列（位置參數）。回傳更新後的餐點，id 與建立時間不變。
  editMeal(id: string, name: string, periods: Period[]): Promise<ApiResult<{ meal: Meal }>>;
  // B3：餐點 id 與時段 id 陣列（位置參數）；只更新時段，不收名稱，第 3 個以後的參數一律忽略（SEC-D #10）。
  updateMealPeriods(id: string, periods: Period[]): Promise<ApiResult<{ meal: Meal }>>;
  // B4：只有餐點 id；從整個餐點庫刪除（所有時段一起）。id 不存在回傳 'not-found'。
  deleteMeal(id: string): Promise<ApiResult>;
  // B5：記錄首次使用引導已完成（寫 hunger-settings.json，契約 §2.3.3）。
  completeOnboarding(): Promise<ApiResult>;
}

// IPC 通道名稱（不在契約內，測試不得依賴）。
export const IPC_CHANNELS = {
  getInitialState: 'hunger:get-initial-state',
  addMeal: 'hunger:add-meal',
  editMeal: 'hunger:edit-meal',
  updateMealPeriods: 'hunger:update-meal-periods',
  deleteMeal: 'hunger:delete-meal',
  completeOnboarding: 'hunger:complete-onboarding',
} as const;
