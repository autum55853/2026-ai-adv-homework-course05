// 整個 repo 只有這一份 ESLint 設定（Issue #10 L-1）；`npm run lint` 與 AC-10 的測試載入同一份（L-3）。
// 不使用 type-aware lint（不設 projectService／parserOptions.project）：AC-10 檢查的示範檔案不在磁碟上（L-2）。
import js from '@eslint/js';
import { defineConfig } from 'eslint/config';
import reactHooks from 'eslint-plugin-react-hooks';
import tseslint from 'typescript-eslint';

// 名稱渲染規則（SEC-A #3、SEC-D #9）：使用者輸入的文字只能用 textContent／createTextNode／框架預設跳脫。
const HTML_INJECTION_PROPERTIES = ['innerHTML', 'outerHTML', 'insertAdjacentHTML'].map((property) => ({
  property,
  message: `禁止使用 ${property}：使用者輸入的文字只能用 textContent、createTextNode 或框架預設的跳脫方式顯示。`,
}));

// flat config 對同一條規則的選項不會合併，後面的設定物件會整個取代前面的（L-6），
// 所以 no-restricted-syntax 的 selector 只在這一處宣告，所有檔案共用。
const DANGEROUS_HTML_MESSAGE =
  '禁止使用 dangerouslySetInnerHTML：使用者輸入的文字只能以 children 或框架的屬性繫結顯示。';
const RESTRICTED_SYNTAX = [
  {
    selector: "JSXAttribute[name.name='dangerouslySetInnerHTML']",
    message: DANGEROUS_HTML_MESSAGE,
  },
  {
    // React.createElement(type, { dangerouslySetInnerHTML: ... }) 的寫法
    selector: "Property[key.name='dangerouslySetInnerHTML'], Property[key.value='dangerouslySetInnerHTML']",
    message: DANGEROUS_HTML_MESSAGE,
  },
];

export default defineConfig([
  {
    name: 'hunger/build-output',
    ignores: ['node_modules/**', 'out/**', 'dist/**', 'release/**', 'coverage/**', 'test-results/**', 'playwright-report/**'],
  },
  {
    name: 'hunger/base',
    files: ['**/*.{ts,tsx}'],
    extends: [js.configs.recommended, tseslint.configs.recommended],
    // L-7：不得用註解停用規則（逐行、指名規則、整檔、JSX 內註解都無效）
    linterOptions: { noInlineConfig: true },
    rules: {
      'no-restricted-properties': ['error', ...HTML_INJECTION_PROPERTIES],
      'no-restricted-syntax': ['error', ...RESTRICTED_SYNTAX],
    },
  },
  {
    // L-6：Hooks 規則只套用到 renderer 元件（程式品質規則，不屬於名稱渲染防護）
    name: 'hunger/renderer-hooks',
    files: ['src/renderer/**/*.tsx'],
    extends: [reactHooks.configs.flat.recommended],
  },
]);
