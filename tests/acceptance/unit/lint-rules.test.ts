// QA 驗收測試：Issue #10 AC-10（SEC-A #3、SEC-D #9）
// 依據：Issue #10「名稱渲染」「測試工具契約」L-1～L-8 與「驗收測試」欄位：以 ESLint 的 Node API
// `new ESLint({ cwd })`＋`lintText` 檢查示範程式碼字串，不在 src/ 放違規檔案（lintText 只在記憶體中檢查，不寫檔）。
// 「規則等級為 error，不可用註解停用」（Issue 名稱渲染段落、L-7）：
// 每個違規示範碼都再加上 eslint-disable 註解變體，lint 仍須回報 severity 2 的違規。
// 假設：
//  - 單元測試框架為 Vitest；ESLint 設定放在專案根目錄、由 `new ESLint({ cwd })` 自動載入（L-1）。
//  - lint 的 exit code 非 0 等價於 ESLint 結果的 errorCount > 0（ESLint CLI 的定義）。
//  - 前端框架定案為 React（Issue L-6，Amber 裁決 K1）；innerHTML／outerHTML／insertAdjacentHTML 由
//    no-restricted-properties 或 no-restricted-syntax 擋下（L-5）；dangerouslySetInnerHTML 由
//    no-restricted-syntax 擋下（L-6，裁決 K4＝(a)，不安裝 eslint-plugin-react）。
//  - 檢查的虛擬路徑（磁碟上不存在，L-2）：src/shared/lint-probe.ts、src/renderer/lint-probe.ts、
//    src/renderer/lint-probe.tsx。
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { ESLint } from 'eslint';
import { expect, test } from 'vitest';

const ROOT = process.cwd();
// L-5：innerHTML 類寫法由這兩條核心規則之一擋下（以 ruleId 比對，其他 plugin 的規則不算）
const RESTRICTION_RULES = ['no-restricted-properties', 'no-restricted-syntax'];
// L-6：dangerouslySetInnerHTML 由 no-restricted-syntax 擋下
const REACT_RULES = ['no-restricted-syntax'];

const PROBE_PATHS = [
  'src/shared/lint-probe.ts',
  'src/renderer/lint-probe.ts',
  'src/renderer/lint-probe.tsx',
];

// 模組層重用同一個實例（每次 new 都要重新載入設定，數十次檢查會拖慢）；lintText 只在記憶體中檢查，不寫檔
const eslint = new ESLint({ cwd: ROOT });

async function lintSnippet(code: string, relativeFilePath: string) {
  const [result] = await eslint.lintText(code, { filePath: resolve(ROOT, relativeFilePath) });
  return result;
}

function errorsFrom(result: ESLint.LintResult, ruleIds: string[]) {
  return result.messages.filter((m) => m.severity === 2 && ruleIds.includes(m.ruleId ?? ''));
}

// L-6：react、react-dom 必須列在 package.json 的 dependencies（不看 devDependencies）
function runtimeDependencyNames(): string[] {
  const pkg = JSON.parse(readFileSync(resolve(ROOT, 'package.json'), 'utf8')) as {
    dependencies?: Record<string, string>;
  };
  return Object.keys(pkg.dependencies ?? {});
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
  // 指定時，回報必須落在「第一個含此字串的那一行」：行號由程式碼字串計算（停用註解會讓行號位移），
  // 避免同一條規則的其他 selector 命中別行而造成假綠。不依賴 message 文字。
  violationLineContains?: string,
): Promise<void> {
  const where = `${filePath} ${variant.label}`;
  const result = await lintSnippet(variant.code, filePath);
  // 沒有解析錯誤、檔案沒有被忽略（否則 errorCount 的判斷沒有意義）
  expect(result.messages.filter((m) => m.fatal), `${where}：不應有解析錯誤`).toEqual([]);
  expect(
    result.messages.filter((m) => /ignored/i.test(m.message)),
    `${where}：示範檔不應被 lint 設定忽略`,
  ).toEqual([]);
  // lint 回報 error（severity 2）→ exit code ≠ 0
  expect(result.errorCount, `${where}：lint 必須回報 error`).toBeGreaterThan(0);
  expect(
    errorsFrom(result, ruleIds).length,
    `${where}：必須由 ${ruleIds.join(' 或 ')} 擋下，註解不能停用`,
  ).toBeGreaterThan(0);
  if (violationLineContains !== undefined) {
    const lineNumber = variant.code.split('\n').findIndex((l) => l.includes(violationLineContains)) + 1;
    expect(lineNumber, `${where}：示範碼必須含「${violationLineContains}」`).toBeGreaterThan(0);
    expect(
      errorsFrom(result, ruleIds).filter((m) => m.line === lineNumber).length,
      `${where}：必須在第 ${lineNumber} 行（含 ${violationLineContains}）回報`,
    ).toBeGreaterThan(0);
  }
}

test('lint 擋下 innerHTML 類寫法', async () => {
  // L-6：前端框架定案為 React；沒有 react 依賴就直接失敗（不可跳過 React 檢查）
  const deps = runtimeDependencyNames();
  expect(deps, 'package.json 的 dependencies 必須有 react（Issue L-6）').toContain('react');
  expect(deps, 'package.json 的 dependencies 必須有 react-dom（Issue L-6）').toContain('react-dom');

  // 所有檔案都必須擋下的寫法：innerHTML／outerHTML 指定、insertAdjacentHTML 呼叫
  const setup = "const el = document.createElement('div');\nconst name = 'x';\n";
  const baseVariants: Variant[] = [
    ...withDisableVariants('innerHTML 指定', setup, 'el.innerHTML = name;\n'),
    ...withDisableVariants('outerHTML 指定', setup, 'el.outerHTML = name;\n'),
    ...withDisableVariants('insertAdjacentHTML 呼叫', setup, "el.insertAdjacentHTML('beforeend', name);\n"),
  ];
  for (const filePath of PROBE_PATHS) {
    for (const variant of baseVariants) {
      await expectBlocked(variant, filePath, RESTRICTION_RULES);
    }

    // 對照組：用 textContent 不應被這兩條規則擋下
    const safe = await lintSnippet(`${setup}el.textContent = name;\n`, filePath);
    expect(safe.messages.filter((m) => m.fatal), `${filePath} 對照組：不應有解析錯誤`).toEqual([]);
    expect(
      safe.messages.filter((m) => /ignored/i.test(m.message)),
      `${filePath} 對照組：示範檔不應被 lint 設定忽略`,
    ).toEqual([]);
    expect(errorsFrom(safe, RESTRICTION_RULES), `${filePath} 對照組：textContent 不得被回報`).toEqual([]);
  }

  // React：dangerouslySetInnerHTML 由 no-restricted-syntax 擋下，同樣套用註解停用變體（含 L-8 的 JSX 註解）
  const head = 'export function Probe({ name }: { name: string }) {\n  return (\n    <div\n';
  const tail = '      dangerouslySetInnerHTML={{ __html: name }}\n    />\n  );\n}\n';
  const childHead = 'export function Probe({ name }: { name: string }) {\n  return (\n    <div>\n';
  const childTail = '      <span dangerouslySetInnerHTML={{ __html: name }} />\n    </div>\n  );\n}\n';
  const reactVariants: Variant[] = [
    { label: 'dangerouslySetInnerHTML（原樣）', code: head + tail },
    {
      label: 'dangerouslySetInnerHTML（// eslint-disable-next-line）',
      code: `${head}      // eslint-disable-next-line\n${tail}`,
    },
    {
      label: 'dangerouslySetInnerHTML（// eslint-disable-next-line no-restricted-syntax）',
      code: `${head}      // eslint-disable-next-line no-restricted-syntax\n${tail}`,
    },
    { label: 'dangerouslySetInnerHTML（檔頭 /* eslint-disable */）', code: `/* eslint-disable */\n${head}${tail}` },
    {
      label: 'dangerouslySetInnerHTML（JSX {/* eslint-disable-next-line */}）',
      code: `${childHead}      {/* eslint-disable-next-line */}\n${childTail}`,
    },
  ];
  for (const variant of reactVariants) {
    await expectBlocked(variant, 'src/renderer/lint-probe.tsx', REACT_RULES, 'dangerouslySetInnerHTML');
  }

  // 對照組：不含 dangerouslySetInnerHTML 的 JSX（以 children 渲染名稱）不應被回報
  const safeJsx = await lintSnippet(
    'export function Probe({ name }: { name: string }) {\n  return <div>{name}</div>;\n}\n',
    'src/renderer/lint-probe.tsx',
  );
  expect(safeJsx.messages.filter((m) => m.fatal), 'JSX 對照組：不應有解析錯誤').toEqual([]);
  expect(
    safeJsx.messages.filter((m) => /ignored/i.test(m.message)),
    'JSX 對照組：示範檔不應被 lint 設定忽略',
  ).toEqual([]);
  expect(errorsFrom(safeJsx, REACT_RULES), 'JSX 對照組：以 children 渲染名稱不得被回報').toEqual([]);
}, 60_000);
