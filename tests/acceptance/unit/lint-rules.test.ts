// QA 驗收測試：Issue #10 AC-10（SEC-A #3、SEC-D #9）
// 依據：Issue #10「名稱渲染」與「驗收測試」欄位：以 ESLint 的 Node API 搭配專案設定檢查示範程式碼字串，
// 不在 src/ 放違規檔案（lintText 只在記憶體中檢查，不寫檔）。
// 假設：
//  - 單元測試框架為 Vitest；ESLint 設定放在專案根目錄、由 `new ESLint()` 自動載入（Issue 未指定檔名）。
//  - lint 的 exit code 非 0 等價於 ESLint 結果的 errorCount > 0（ESLint CLI 的定義）。
//  - Issue 規定「以 no-restricted-properties／no-restricted-syntax 禁止 innerHTML、outerHTML、
//    insertAdjacentHTML」，所以檢查回報的規則 ID 必須是這兩者之一；
//    `vue/no-v-html`、`react/no-danger` 依「所選框架」啟用，框架由 package.json 依賴判斷。
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { ESLint } from 'eslint';
import { expect, test } from 'vitest';

const ROOT = process.cwd();
const RESTRICTION_RULES = ['no-restricted-properties', 'no-restricted-syntax'];

async function lintSnippet(code: string, relativeFilePath: string) {
  const eslint = new ESLint({ cwd: ROOT });
  const [result] = await eslint.lintText(code, { filePath: resolve(ROOT, relativeFilePath) });
  return result;
}

function errorsFrom(result: ESLint.LintResult, ruleIds: string[]) {
  return result.messages.filter((m) => m.severity === 2 && ruleIds.includes(m.ruleId ?? ''));
}

function dependencyNames(): string[] {
  const pkg = JSON.parse(readFileSync(resolve(ROOT, 'package.json'), 'utf8')) as {
    dependencies?: Record<string, string>;
    devDependencies?: Record<string, string>;
  };
  return [...Object.keys(pkg.dependencies ?? {}), ...Object.keys(pkg.devDependencies ?? {})];
}

test('lint 擋下 innerHTML 類寫法', async () => {
  const deps = dependencyNames();

  // 所有框架都必須擋下的寫法：innerHTML／outerHTML 指定、insertAdjacentHTML 呼叫
  const baseSnippets: Array<{ label: string; code: string }> = [
    { label: 'innerHTML 指定', code: "const el = document.createElement('div');\nconst name = 'x';\nel.innerHTML = name;\n" },
    { label: 'outerHTML 指定', code: "const el = document.createElement('div');\nconst name = 'x';\nel.outerHTML = name;\n" },
    {
      label: 'insertAdjacentHTML 呼叫',
      code: "const el = document.createElement('div');\nconst name = 'x';\nel.insertAdjacentHTML('beforeend', name);\n",
    },
  ];

  for (const { label, code } of baseSnippets) {
    const result = await lintSnippet(code, 'src/shared/lint-probe.ts');
    // 沒有解析錯誤、檔案沒有被忽略（否則 errorCount 的判斷沒有意義）
    expect(result.messages.filter((m) => m.fatal), `${label}：不應有解析錯誤`).toEqual([]);
    expect(
      result.messages.filter((m) => /ignored/i.test(m.message)),
      `${label}：示範檔不應被 lint 設定忽略`,
    ).toEqual([]);
    // lint 回報 error（severity 2）→ exit code ≠ 0
    expect(result.errorCount, `${label}：lint 必須回報 error`).toBeGreaterThan(0);
    expect(
      errorsFrom(result, RESTRICTION_RULES).length,
      `${label}：必須由 no-restricted-properties 或 no-restricted-syntax 擋下`,
    ).toBeGreaterThan(0);
  }

  // 對照組：用 textContent 不應被這兩條規則擋下
  const safe = await lintSnippet(
    "const el = document.createElement('div');\nconst name = 'x';\nel.textContent = name;\n",
    'src/shared/lint-probe.ts',
  );
  expect(errorsFrom(safe, RESTRICTION_RULES)).toEqual([]);

  // 依所選框架啟用的規則（Issue：vue/no-v-html 或 react/no-danger）
  if (deps.includes('vue')) {
    const vue = await lintSnippet(
      '<template>\n  <div v-html="name"></div>\n</template>\n<script setup lang="ts">\nconst name = "x";\n</script>\n',
      'src/renderer/lint-probe.vue',
    );
    expect(vue.messages.filter((m) => m.fatal)).toEqual([]);
    expect(vue.errorCount).toBeGreaterThan(0);
    expect(errorsFrom(vue, ['vue/no-v-html']).length).toBeGreaterThan(0);
  }
  if (deps.includes('react')) {
    const react = await lintSnippet(
      "export function Probe({ name }: { name: string }) {\n  return <div dangerouslySetInnerHTML={{ __html: name }} />;\n}\n",
      'src/renderer/lint-probe.tsx',
    );
    expect(react.messages.filter((m) => m.fatal)).toEqual([]);
    expect(react.errorCount).toBeGreaterThan(0);
    expect(errorsFrom(react, ['react/no-danger']).length).toBeGreaterThan(0);
  }
});
