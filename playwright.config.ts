import { defineConfig } from '@playwright/test';

// E-2：testMatch 只收 tests/acceptance/e2e 與 tests/integration 的 *.spec.ts（Vitest 的 *.test.ts 不在內）。
export default defineConfig({
  testDir: 'tests',
  testMatch: ['acceptance/e2e/**/*.spec.ts', 'integration/**/*.spec.ts'],
  // 每個測試都啟動一個 Electron App，彼此以獨立的 userData 目錄隔離；序列執行避免視窗互相干擾。
  workers: 1,
  fullyParallel: false,
  timeout: 60_000,
  retries: 0,
  outputDir: 'test-results',
  reporter: [['list'], ['html', { open: 'never', outputFolder: 'playwright-report' }]],
  use: {
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
});
