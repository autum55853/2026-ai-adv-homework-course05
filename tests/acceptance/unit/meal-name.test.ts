// QA 驗收測試：Issue #12 AC-4（normalizeName）、AC-7（countChars）、AC-13（isSameName）、
//              AC-15（utf16Length）、AC-16（nameKey）
// 依據：Issue #12「規則或規格」名稱規則、「驗收測試介面」、「錯誤與邊界情境」、「驗收條件」「驗收測試」；
//       Amber 2026-12-22 裁決 D1（英文大小寫只折疊 A–Z）、SEC-D #8（不使用 NFKC、不使用 toLocaleLowerCase）。
// 介面：`src/shared/meal-name.ts` 匯出
//   normalizeName(raw)：trim 後的名稱；countChars(raw)：trim 後的 grapheme 數；
//   utf16Length(raw)：trim 後的 UTF-16 code unit 數；nameKey(raw)：比對鍵；isSameName(a, b)：nameKey 相等。
//
// 特殊字元一律以跳脫序列寫出，避免編輯器或檔案編碼把它們正規化，也讓閱讀時看得出實際碼位。
import { expect, test } from 'vitest';
import { countChars, isSameName, nameKey, normalizeName, utf16Length } from '../../../src/shared/meal-name';

// 組合 emoji 與組合字元（Issue：👨‍👩‍👧、👍🏽、U+0301）
const FAMILY = '\u{1F468}‍\u{1F469}‍\u{1F467}'; // 👨‍👩‍👧：3 個 emoji 以 ZWJ 相連，1 個字、UTF-16 長度 8
const THUMBS_UP = '\u{1F44D}\u{1F3FD}'; // 👍🏽：emoji＋膚色修飾符，1 個字、UTF-16 長度 4
const ACUTE = '́'; // 組合重音符號

test('normalizeName 去除前後空白', () => {
  // --- AC-4：前後空格去掉，中間的空格保留 ---
  expect(normalizeName(' 牛肉麵 ')).toBe('牛肉麵');
  expect(normalizeName('牛肉麵')).toBe('牛肉麵');
  expect(normalizeName('  牛 肉 麵  ')).toBe('牛 肉 麵');

  // --- 全空白與空字串 → 空字串（名稱不可空白由呼叫端判斷） ---
  expect(normalizeName('')).toBe('');
  expect(normalizeName('   ')).toBe('');
  expect(normalizeName(' \t\r\n ')).toBe('');

  // --- 空白的定義＝JavaScript String.prototype.trim()（Issue：「以 JavaScript trim() 的空白定義」） ---
  // 含全形空格 U+3000、不換行空格 U+00A0、BOM U+FEFF、行分隔 U+2028、段分隔 U+2029、U+2003 em space
  const whitespaceSamples = [
    '　牛肉麵　',
    ' 牛肉麵 ',
    '﻿牛肉麵﻿',
    ' 牛肉麵 ',
    ' 牛肉麵 ',
    '\v\f牛肉麵\v\f',
    '　 \t牛肉麵\n  ',
  ];
  for (const sample of whitespaceSamples) {
    expect(normalizeName(sample), JSON.stringify(sample)).toBe(sample.trim());
    expect(normalizeName(sample), JSON.stringify(sample)).toBe('牛肉麵');
  }
  // trim() 不認的字元（零寬空格 U+200B）不是空白，必須保留
  expect(normalizeName('​牛肉麵')).toBe('​牛肉麵');

  // --- 只去前後空白：不改大小寫、不轉全形半形（儲存「保留使用者輸入的寫法」） ---
  expect(normalizeName(' Ｓｕｂｗａｙ ')).toBe('Ｓｕｂｗａｙ');
  expect(normalizeName(' SubWay ')).toBe('SubWay');
  expect(normalizeName(' ７－１１ ')).toBe('７－１１');
  // 中間的全形空格也保留（只有 nameKey 才會把它換成半形空格）
  expect(normalizeName(' 牛　肉麵 ')).toBe('牛　肉麵');

  // --- 組合 emoji 與組合字元不被拆開或修改 ---
  expect(normalizeName(` 家庭餐${FAMILY} `)).toBe(`家庭餐${FAMILY}`);
  expect(normalizeName(` a${ACUTE.repeat(64)} `)).toBe(`a${ACUTE.repeat(64)}`);
});

test('countChars 以 grapheme 計算組合 emoji', () => {
  // --- AC-7：兩個指定字串 ---
  expect(countChars(`家庭餐${FAMILY}`)).toBe(4);
  expect(countChars(`紅燒半筋半肉牛${THUMBS_UP}`)).toBe(8); // 7 個中文字＋👍🏽

  // --- 組合 emoji 單獨算 1 個字（即使 UTF-16 很長） ---
  expect(countChars(FAMILY)).toBe(1);
  expect(countChars(THUMBS_UP)).toBe(1);
  expect(countChars('\u{1F1F9}\u{1F1FC}')).toBe(1); // 🇹🇼 國旗＝2 個區域指示符
  expect(countChars('1️⃣')).toBe(1); // 1️⃣ 鍵帽
  expect(countChars('\u{1F600}')).toBe(1); // 單一 emoji（UTF-16 長度 2）
  expect(countChars('\u{20BB7}')).toBe(1); // 𠮷：增補平面的中文字（UTF-16 長度 2）

  // --- 組合字元：1 個英文字母後接多個組合重音符號＝畫面上 1 個字 ---
  expect(countChars(`a${ACUTE}`)).toBe(1);
  expect(countChars(`a${ACUTE.repeat(64)}`)).toBe(1);
  expect(countChars(`a${ACUTE.repeat(63)}`)).toBe(1);

  // --- 中間的空格、英數字、符號都各算 1 個字 ---
  expect(countChars('牛 肉 麵')).toBe(5);
  expect(countChars('abc123')).toBe(6);
  expect(countChars('7-11')).toBe(4);
  expect(countChars('A&B!')).toBe(4);
  expect(countChars('牛　肉')).toBe(3); // 中間的全形空格也算 1 個字

  // --- 前後空白不算（含全形空格、換行） ---
  expect(countChars(' 牛肉麵 ')).toBe(3);
  expect(countChars('　牛肉麵　')).toBe(3);
  expect(countChars('\n牛肉麵\t')).toBe(3);

  // --- 空白與空字串 ---
  expect(countChars('')).toBe(0);
  expect(countChars('   ')).toBe(0);
  expect(countChars('　 \t')).toBe(0);

  // --- 8 字上限的邊界：9 字、8 字（不在此判斷是否合法，只驗證計數） ---
  expect(countChars('招牌紅燒半筋半肉麵')).toBe(9);
  expect(countChars('紅燒半筋半肉牛麵')).toBe(8);
  expect(countChars(`abcdefgh${'i'}${ACUTE.repeat(60)}`)).toBe(9); // 9 個字、UTF-16 長度 69（Issue「同時超過 8 字與 64」）
});

test('isSameName 忽略前後空白英文大小寫與全形半形', () => {
  // --- AC-16 / AC-13：判定同名 ---
  expect(isSameName('Subway', 'Subway')).toBe(true);
  expect(isSameName('ｓｕｂｗａｙ', 'Subway')).toBe(true); // 全形小寫
  expect(isSameName('ＳＵＢＷＡＹ', 'Subway')).toBe(true); // 全形大寫
  expect(isSameName(' subway ', 'Subway')).toBe(true); // 前後空白＋大小寫
  expect(isSameName('subway', 'Subway')).toBe(true);
  expect(isSameName('SUBWAY', 'Subway')).toBe(true);
  expect(isSameName('７－１１', '7-11')).toBe(true); // 全形數字與全形連字號
  expect(isSameName('７-１１', '7-11')).toBe(true); // 半形與全形混用
  expect(isSameName('牛　肉麵', '牛 肉麵')).toBe(true); // 中間的全形空格＝半形空格
  expect(isSameName('　Subway　', 'subway')).toBe(true); // 前後全形空格視為空白
  // 對稱：交換參數結果相同
  expect(isSameName('Subway', 'ｓｕｂｗａｙ')).toBe(true);
  expect(isSameName('7-11', '７－１１')).toBe(true);

  // --- AC-16：判定不同名 ---
  expect(isSameName('①', '1')).toBe(false); // 不在全形對映範圍（NFKC 才會視為相同）
  expect(isSameName('1', '①')).toBe(false);
  expect(isSameName('ﬁ', 'fi')).toBe(false); // 連字（NFKC 才會視為相同）
  expect(isSameName('ｱ', 'ア')).toBe(false); // 半形片假名（NFKC 才會視為相同）
  expect(isSameName('Ⅰ', 'I')).toBe(false); // 羅馬數字（NFKC 才會視為相同）
  expect(isSameName('牛肉麵', '牛肉面')).toBe(false);
  expect(isSameName('Subway', 'Subways')).toBe(false);
  expect(isSameName('牛肉麵', '牛 肉麵')).toBe(false); // 中間的空格有意義
  expect(isSameName('A B', 'AB')).toBe(false);
  expect(isSameName('7-11', '7_11')).toBe(false);

  // --- 英文大小寫只折疊 A–Z（Amber 2026-12-22 裁決 D1）：非英文字母的大小寫不同＝不同名 ---
  expect(isSameName('Café', 'CAFÉ')).toBe(false);
  expect(isSameName('é', 'É')).toBe(false);
  expect(isSameName('Café', 'café')).toBe(true); // A–Z 仍折疊（C／c），非英文字母 é 兩邊相同

  // --- 空名稱彼此相同（呼叫端會先判斷空白不可新增；這裡只驗證比較結果） ---
  expect(isSameName('', '  ')).toBe(true);
  expect(isSameName('', 'Subway')).toBe(false);

  // --- 與 nameKey 一致（Issue：`isSameName(a, b)` 即 `nameKey(a) === nameKey(b)`） ---
  const samples = ['Subway', 'ｓｕｂｗａｙ', ' subway ', '７－１１', '7-11', '①', '1', 'ﬁ', 'fi', 'Café', 'CAFÉ', ''];
  for (const a of samples) {
    for (const b of samples) {
      expect(isSameName(a, b), `${JSON.stringify(a)} vs ${JSON.stringify(b)}`).toBe(nameKey(a) === nameKey(b));
    }
  }
});

test('utf16Length 計算 trim 後的 UTF-16 長度', () => {
  // --- AC-15：1 個英文字母後接 64 個組合重音符號＝65（超過 64）；接 63 個＝64（剛好） ---
  expect(utf16Length(`a${ACUTE.repeat(64)}`)).toBe(65);
  expect(utf16Length(`a${ACUTE.repeat(63)}`)).toBe(64);
  expect(utf16Length(`a${ACUTE.repeat(62)}`)).toBe(63);

  // --- 同時超過 8 字與 64：9 個字、UTF-16 長度 69 ---
  expect(utf16Length(`abcdefghi${ACUTE.repeat(60)}`)).toBe(69);

  // --- trim 後才計算：前後空白（含全形空格）不算 ---
  expect(utf16Length(' 牛肉麵 ')).toBe(3);
  expect(utf16Length('　牛肉麵　')).toBe(3);
  expect(utf16Length(`  a${ACUTE.repeat(63)}  `)).toBe(64);
  expect(utf16Length('')).toBe(0);
  expect(utf16Length('   ')).toBe(0);

  // --- 組合 emoji 與增補平面字元的 UTF-16 長度遠大於 grapheme 數 ---
  expect(utf16Length(FAMILY)).toBe(8);
  expect(utf16Length(THUMBS_UP)).toBe(4);
  expect(utf16Length('\u{20BB7}')).toBe(2);
  expect(utf16Length(`家庭餐${FAMILY}`)).toBe(11);
  expect(utf16Length('牛肉麵')).toBe(3);

  // --- 與 normalizeName 一致（Issue：即 `normalizeName(raw).length`） ---
  const samples = [' 牛肉麵 ', `a${ACUTE.repeat(64)}`, FAMILY, `\u3000${THUMBS_UP}\n`, '', '   ', 'Ｓｕｂｗａｙ', '​牛'];
  for (const sample of samples) {
    expect(utf16Length(sample), JSON.stringify(sample)).toBe(normalizeName(sample).length);
  }

  // --- 長度對「使用者輸入的原字串（trim 後）」計算，不對正規化後的比對鍵計算（SEC-D #8） ---
  // 全形英文 Ａ（U+FF21）64 個：原字串 UTF-16 長度 64（全形字元都在基本平面，每個 1 個 code unit）
  expect(utf16Length('\uFF21'.repeat(64))).toBe(64);
  expect(utf16Length('\uFF21'.repeat(65))).toBe(65);
});

test('nameKey 只對映全形 ASCII 與全形空格且不使用 NFKC', () => {
  // --- AC-16：Issue 的範例 ---
  expect(nameKey('Subway')).toBe('subway');
  expect(nameKey('ｓｕｂｗａｙ')).toBe('subway');
  expect(nameKey('ＳＵＢＷＡＹ')).toBe('subway');
  expect(nameKey(' subway ')).toBe('subway');
  expect(nameKey('７－１１')).toBe('7-11');
  expect(nameKey('7-11')).toBe('7-11');

  // --- 步驟 1：trim（JavaScript 的空白定義，含全形空格） ---
  expect(nameKey('  Subway  ')).toBe('subway');
  expect(nameKey('　Subway　')).toBe('subway');
  expect(nameKey('\n牛肉麵\t')).toBe('牛肉麵');
  expect(nameKey('   ')).toBe('');
  expect(nameKey('')).toBe('');

  // --- 步驟 2：全形轉半形，範圍 U+FF01–U+FF5E 各減 0xFEE0；U+3000 轉成 U+0020 ---
  expect(nameKey('！')).toBe('!'); // 範圍起點
  expect(nameKey('～')).toBe('~'); // 範圍終點
  expect(nameKey('０１２')).toBe('012'); // 全形數字
  expect(nameKey('ａｂｃ')).toBe('abc'); // 全形小寫（先轉半形）
  expect(nameKey('ＡＢＣ')).toBe('abc'); // 全形大寫（轉半形後再轉小寫）
  expect(nameKey('－')).toBe('-'); // 全形連字號
  expect(nameKey('牛　肉')).toBe('牛 肉'); // 中間的全形空格 → 半形空格
  expect(nameKey('牛　　肉')).toBe('牛  肉'); // 逐字轉換，不合併空格
  // 範圍外的相鄰碼位不轉換
  expect(nameKey('＀')).toBe('＀');
  expect(nameKey('｟')).toBe('｟');
  expect(nameKey('｠')).toBe('｠');
  // 窮舉整個全形 ASCII 範圍：每個字元都對映到對應的半形字元（A–Z 再轉小寫）
  for (let code = 0xff01; code <= 0xff5e; code += 1) {
    const half = String.fromCharCode(code - 0xfee0);
    const expected = half >= 'A' && half <= 'Z' ? half.toLowerCase() : half;
    expect(nameKey(String.fromCharCode(code)), `U+${code.toString(16).toUpperCase()}`).toBe(expected);
  }

  // --- 步驟 3：只把 A–Z 轉成 a–z ---
  expect(nameKey('ABCXYZ')).toBe('abcxyz');
  expect(nameKey('Hello World')).toBe('hello world');
  expect(nameKey('abc')).toBe('abc');
  // 非 A–Z 的字母不折疊（Amber 2026-12-22 裁決 D1；toLowerCase() 會把 É 變成 é）
  expect(nameKey('É')).toBe('É');
  expect(nameKey('é')).toBe('é');
  expect(nameKey('CAFÉ')).toBe('cafÉ');
  expect(nameKey('Ǆ')).toBe('Ǆ'); // U+01C4
  expect(nameKey('Σ')).toBe('Σ'); // 希臘大寫
  expect(nameKey('İ')).toBe('İ'); // U+0130：toLowerCase() 會變成 i + U+0307
  expect(nameKey('\uFF21')).toBe('a'); // 全形 A 屬於全形對映範圍，先轉成 A 再轉成 a

  // --- 不使用 NFKC（SEC-D #8）：這些字元在 NFKC 下會變成別的字，本函式必須原樣保留 ---
  expect(nameKey('①')).toBe('①'); // NFKC → 1
  expect(nameKey('ﬁ')).toBe('ﬁ'); // U+FB01，NFKC → fi
  expect(nameKey('ｱ')).toBe('ｱ'); // 半形片假名 U+FF71，NFKC → ア
  expect(nameKey('Ⅻ')).toBe('Ⅻ'); // U+216B，NFKC → XII
  expect(nameKey('㈱')).toBe('㈱'); // U+3231，NFKC → (株)
  expect(nameKey('㎏')).toBe('㎏'); // U+338F，NFKC → kg
  expect(nameKey('²')).toBe('²'); // U+00B2，NFKC → 2
  expect(nameKey(' ')).toBe(''); // 不換行空格是 trim() 的空白，單獨出現會被去掉
  // 組合字元與 emoji 不被正規化（NFC／NFD／NFKC 都會改變 e + U+0301）
  expect(nameKey('é')).toBe('é');
  expect(nameKey('é')).toBe('é');
  expect(nameKey('é')).not.toBe(nameKey('é'));
  expect(nameKey(FAMILY)).toBe(FAMILY);
  expect(nameKey(THUMBS_UP)).toBe(THUMBS_UP);

  // --- 不使用 toLocaleLowerCase：結果與執行環境的語系無關，I 一律變成 i ---
  expect(nameKey('I')).toBe('i');
  expect(nameKey('TITLE')).toBe('title');

  // --- 比對鍵只拿來比對：重複套用結果不變，且不同輸入的比對鍵互不干擾 ---
  const samples = ['Subway', 'ＳＵＢＷＡＹ', '７－１１', ' 牛　肉麵 ', 'Café', '①', 'ﬁ'];
  for (const sample of samples) {
    expect(nameKey(nameKey(sample)), JSON.stringify(sample)).toBe(nameKey(sample));
  }
});
