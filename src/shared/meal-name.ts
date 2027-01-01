// 餐點名稱規則（Issue #12「名稱規則」）：main 與 renderer 共用同一份，以 main 的判斷為準（SEC-D #8、SEC-C #6）。

// 名稱上限（Issue #12）：8 個字（grapheme）、trim 後的 UTF-16 長度 64。
export const MAX_NAME_CHARS = 8;
export const MAX_NAME_UTF16_LENGTH = 64;

// 名稱以 grapheme cluster 計算，組合 emoji（👨‍👩‍👧、👍🏽）算 1 個字。
const graphemeSegmenter = new Intl.Segmenter(undefined, { granularity: 'grapheme' });

// 去掉前後空白，空白的定義就是 JavaScript 的 String.prototype.trim()。儲存與顯示都用這個結果，保留使用者輸入的寫法。
export function normalizeName(raw: string): string {
  return raw.trim();
}

// 使用者看到的字數（trim 後的 grapheme 數）。
export function countChars(raw: string): number {
  return Array.from(graphemeSegmenter.segment(normalizeName(raw))).length;
}

// trim 後的 UTF-16 code unit 數（即 JavaScript 的 string.length）。
export function utf16Length(raw: string): number {
  return normalizeName(raw).length;
}

const FULLWIDTH_ASCII = /[\uFF01-\uFF5E]/g;
const FULLWIDTH_SPACE = /\u3000/g;
const ASCII_UPPERCASE = /[A-Z]/g;
const FULLWIDTH_OFFSET = 0xfee0;
const CASE_OFFSET = 0x20;

// 比對鍵（Issue #12「名稱規則」，Amber 2026-12-22 裁決 D1）：
// 1. trim；2. 全形轉半形（U+FF01–U+FF5E 各減 0xFEE0，U+3000 轉成 U+0020）；3. 只把 A–Z 轉成 a–z。
// 不使用 NFKC 或 toLocaleLowerCase（SEC-D #8：會把 ① 與 1、ﬁ 與 fi 視為相同，超出 PRD 範圍）。
// 比對鍵只拿來比對，不寫入檔案、不顯示在畫面上。
export function nameKey(raw: string): string {
  return normalizeName(raw)
    .replace(FULLWIDTH_ASCII, (char) => String.fromCharCode(char.charCodeAt(0) - FULLWIDTH_OFFSET))
    .replace(FULLWIDTH_SPACE, ' ')
    .replace(ASCII_UPPERCASE, (char) => String.fromCharCode(char.charCodeAt(0) + CASE_OFFSET));
}

export function isSameName(a: string, b: string): boolean {
  return nameKey(a) === nameKey(b);
}
