import react from '@vitejs/plugin-react';
import { defineConfig } from 'electron-vite';
import type { Plugin } from 'vite';

// 只在 `npm run dev`（vite dev server）時放寬 CSP：HMR 需要 inline script 與 WebSocket。
// 正式 build 的 index.html 維持嚴格的 CSP（connect-src 'none'）。
const devOnlyCsp: Plugin = {
  name: 'hunger-dev-csp',
  apply: 'serve',
  transformIndexHtml(html) {
    return html.replace(
      /(http-equiv="Content-Security-Policy"\s+content=")[^"]*(")/,
      `$1default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; connect-src 'self' ws://localhost:*; font-src 'self'; img-src 'self' data:; object-src 'none'; frame-src 'none'$2`,
    );
  },
};

export default defineConfig({
  main: {},
  preload: {},
  renderer: {
    plugins: [react(), devOnlyCsp],
    build: {
      // 字型不可內嵌成 data: URL（CSP font-src 只允許 'self'）
      assetsInlineLimit: 0,
    },
  },
});
