import type { HungerApi } from '../src/shared/hunger-api';

// preload 以 contextBridge 暴露的 window.hunger（契約 §3）。
declare global {
  interface Window {
    hunger: HungerApi;
  }
}
