// QA 驗收測試：Issue #10 AC-10（SEC-A #3、SEC-D #9）
// 依據：Issue #10「名稱渲染」與「驗收測試」欄位：以 ESLint 的 Node API 搭配專案設定檢查示範程式碼字串，
// 不在 src/ 放違規檔案（lintText 只在記憶體中檢查，不寫檔）。
// 「規則等級為 error，不可用註解逐行停用」（Issue 名稱渲染段落；Amber 審核後補入）：
// 每個違規示範碼都再加上 eslint-disable 註解變體，lint 仍須回報 severity 2 的違規。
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

interface Variant {
  label: string;
  code: string;
}

// 同一段違規碼的四種寫法：原樣、下一行停用、指名規則的下一行停用、檔頭整檔停用
function withDisableVariants(label: string, setup: string, violation: string): Variant[] {
  return [
    { label: `${label}（原樣）`, code: setup + violation },
    { label: `${label}（// eslint-disable-next-line）`, code: `${setup}// eslint-disable-next-line\n${violation}` },
    {
      label: `${label}（// eslint-disable-next-line 指名規則）`,
      code: `${setup}// eslint-disable-next-line no-restricted-properties, no-restricted-syntax\n${violation}`,
    },
    { label: `${label}（檔頭 /* eslint-disable */）`, code: `/* eslint-disable */\n${setup}${violation}` },
  ];
}

async function expectBlocked(
  variant: Variant,
  filePath: string,
  ruleIds: string[],
): Promise<void> {
  const result = await lintSnippet(variant.code, filePath);
  // 沒有解析錯誤、檔案沒有被忽略（否則 errorCount 的判斷沒有意義）
  expect(result.messages.filter((m) => m.fatal), `${variant.label}：不應有解析錯誤`).toEqual([]);
  expect(
    result.messages.filter((m) => /ignored/i.test(m.message)),
    `${variant.label}：示範檔不應被 lint 設定忽略`,
  ).toEqual([]);
  // lint 回報 error（severity 2）→ exit code ≠ 0
  expect(result.errorCount, `${variant.label}：lint 必須回報 error`).toBeGreaterThan(0);
  expect(
    errorsFrom(result, ruleIds).length,
    `${variant.label}：必須由 ${ruleIds.join(' 或 ')} 擋下，註解不能停用`,
  ).toBeGreaterThan(0);
}

test('lint 擋下 innerHTML 類寫法', async () => {
  const deps = dependencyNames();

  // 所有框架都必須擋下的寫法：innerHTML／outerHTML 指定、insertAdjacentHTML 呼叫
  const setup = "const el = document.createElement('div');\nconst name = 'x';\n";
  const baseVariants: Variant[] = [
    ...withDisableVariants('innerHTML 指定', setup, 'el.innerHTML = name;\n'),
    ...withDisableVariants('outerHTML 指定', setup, 'el.outerHTML = name;\n'),
    ...withDisableVariants('insertAdjacentHTML 呼叫', setup, "el.insertAdjacentHTML('beforeend', name);\n"),
  ];
  for (const variant of baseVariants) {
    await expectBlocked(variant, 'src/shared/lint-probe.ts', RESTRICTION_RULES);
  }

  // 對照組：用 textContent 不應被這兩條規則擋下
  const safe = await lintSnippet(`${setup}el.textContent = name;\n`, 'src/shared/lint-probe.ts');
  expect(errorsFrom(safe, RESTRICTION_RULES)).toEqual([]);

  // 依所選框架啟用的規則（Issue：vue/no-v-html 或 react/no-danger），同樣套用註解停用變體
  if (deps.includes('vue')) {
    const script = '<script setup lang="ts">\nconst name = "x";\n</script>\n';
    const vueVariants: Variant[] = [
      { label: 'v-html（原樣）', code: `<template>\n  <div v-html="name"></div>\n</template>\n${script}` },
      {
        label: 'v-html（<!-- eslint-disable-next-line -->）',
        code: `<template>\n  <!-- eslint-disable-next-line -->\n  <div v-html="name"></div>\n</template>\n${script}`,
      },
      {
        label: 'v-html（<!-- eslint-disable-next-line vue/no-v-html -->）',
        code: `<template>\n  <!-- eslint-disable-next-line vue/no-v-html -->\n  <div v-html="name"></div>\n</template>\n${script}`,
      },
      {
        label: 'v-html（檔頭 <!-- eslint-disable --> 與 /* eslint-disable */）',
        code: `<!-- eslint-disable -->\n<template>\n  <div v-html="name"></div>\n</template>\n<script setup lang="ts">\n/* eslint-disable */\nconst name = "x";\n</script>\n`,
      },
    ];
    for (const variant of vueVariants) {
      await expectBlocked(variant, 'src/renderer/lint-probe.vue', ['vue/no-v-html']);
    }
  }
  if (deps.includes('react')) {
    const head = 'export function Probe({ name }: { name: string }) {\n  return (\n    <div\n';
    const tail = '      dangerouslySetInnerHTML={{ __html: name }}\n    />\n  );\n}\n';
    const reactVariants: Variant[] = [
      { label: 'dangerouslySetInnerHTML（原樣）', code: head + tail },
      {
        label: 'dangerouslySetInnerHTML（// eslint-disable-next-line）',
        code: `${head}      // eslint-disable-next-line\n${tail}`,
      },
      {
        label: 'dangerouslySetInnerHTML（// eslint-disable-next-line react/no-danger）',
        code: `${head}      // eslint-disable-next-line react/no-danger\n${tail}`,
      },
      { label: 'dangerouslySetInnerHTML（檔頭 /* eslint-disable */）', code: `/* eslint-disable */\n${head}${tail}` },
    ];
    for (const variant of reactVariants) {
      await expectBlocked(variant, 'src/renderer/lint-probe.tsx', ['react/no-danger']);
    }
  }
});
