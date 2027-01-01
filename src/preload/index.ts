import { contextBridge, ipcRenderer } from 'electron';
import { IPC_CHANNELS } from '../shared/hunger-api';
import type { ApiResult, HungerApi } from '../shared/hunger-api';

// 只暴露契約 §3.3 表列的方法（目前是 A1 getInitialState、B1 addMeal、B2 editMeal、B3 updateMealPeriods、B4 deleteMeal、B5 completeOnboarding），不暴露 ipcRenderer 本身或通用的 invoke(channel, ...)。
// 每個方法都是 ipcRenderer.invoke 對 ipcMain.handle（契約 §5.11）。
// 不以 reject 表示業務失敗（契約 §3.1.2）：參數個數或型別不對（含無法傳遞的值）一律 resolve invalid-input，不得 throw；
// 參數原樣交給 main，由 main 驗證。
async function invoke(channel: string, args: unknown[]): Promise<ApiResult<object>> {
  try {
    return (await ipcRenderer.invoke(channel, args)) as ApiResult<object>;
  } catch {
    return { ok: false, error: 'invalid-input' };
  }
}

const api = {
  getInitialState: () => invoke(IPC_CHANNELS.getInitialState, []),
  addMeal: (...args: unknown[]) => invoke(IPC_CHANNELS.addMeal, args),
  editMeal: (...args: unknown[]) => invoke(IPC_CHANNELS.editMeal, args),
  updateMealPeriods: (...args: unknown[]) => invoke(IPC_CHANNELS.updateMealPeriods, args),
  deleteMeal: (...args: unknown[]) => invoke(IPC_CHANNELS.deleteMeal, args),
  completeOnboarding: (...args: unknown[]) => invoke(IPC_CHANNELS.completeOnboarding, args),
} as HungerApi;

contextBridge.exposeInMainWorld('hunger', Object.freeze(api));
