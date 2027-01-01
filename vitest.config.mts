import { defineConfig } from 'vitest/config';

// U-2：只收 tests/acceptance/unit 與 tests/unit 的 *.test.ts（Playwright 的 *.spec.ts 不在內）。
// U-3：覆蓋率以 include 明列 src 下的原始檔，沒被 import 的新檔案也會計入；
// exclude 只列 Electron main／preload 的入口與膠合程式，不用註解逐行忽略。
export default defineConfig({
  test: {
    include: ['tests/acceptance/unit/**/*.test.ts', 'tests/unit/**/*.test.ts'],
    // jsdom 沒有的 canvas 2D 與 document.fonts 的替身（#15 扇區名稱量測）；不收任何測試、不影響 include
    setupFiles: ['tests/unit/support/dom-stubs.ts'],
    coverage: {
      provider: 'v8',
      include: ['src/**/*.{ts,tsx}'],
      exclude: ['src/main/**', 'src/preload/**'],
      reporter: ['text', 'html'],
      reportsDirectory: 'coverage',
      thresholds: {
        statements: 100,
        branches: 100,
        functions: 100,
        lines: 100,
      },
    },
  },
});
