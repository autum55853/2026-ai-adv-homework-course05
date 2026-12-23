import { contextBridge } from 'electron';

// 本 Issue 不暴露任何 API（Electron 視窗資安基線）。之後各 Issue 只能在這裡加上明列的最小 API，
// 不可暴露 ipcRenderer 本身或通用的 invoke(channel, ...)。
contextBridge.exposeInMainWorld('hunger', Object.freeze({}));
