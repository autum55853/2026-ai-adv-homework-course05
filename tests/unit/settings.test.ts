import { describe, expect, test } from 'vitest';
import { SETTINGS_FILE_NAME, parseSettings, serializeSettings } from '../../src/shared/settings';

test('設定檔固定檔名是 hunger-settings.json（驗收測試契約）', () => {
  expect(SETTINGS_FILE_NAME).toBe('hunger-settings.json');
});

describe('parseSettings（契約 §2.3、§2.1.3、§2.1.4）', () => {
  test.each([true, false])('合法內容：onboardingCompleted %s', (value) => {
    expect(parseSettings(JSON.stringify({ version: 1, onboardingCompleted: value }))).toEqual({ onboardingCompleted: value });
  });

  test('鍵的順序不影響判斷', () => {
    expect(parseSettings('{"onboardingCompleted":true,"version":1}')).toEqual({ onboardingCompleted: true });
  });

  test.each([
    ['非 JSON（被截斷）', '{"onboardingCompleted": tru'],
    ['空字串', ''],
    ['合法 JSON 但是陣列', '[]'],
    ['合法 JSON 但是 null', 'null'],
    ['合法 JSON 但是字串', '"true"'],
    ['合法 JSON 但是數字', '1'],
    ['缺少 version', '{"onboardingCompleted":true}'],
    ['缺少 onboardingCompleted', '{"version":1}'],
    ['version 不是 1', '{"version":2,"onboardingCompleted":true}'],
    ['version 是字串', '{"version":"1","onboardingCompleted":true}'],
    ['onboardingCompleted 不是布林', '{"version":1,"onboardingCompleted":"true"}'],
    ['多出未列的鍵', '{"version":1,"onboardingCompleted":true,"theme":"dark"}'],
    ['空物件', '{}'],
  ])('損毀：%s → null', (_title, text) => {
    expect(parseSettings(text)).toBeNull();
  });
});

describe('serializeSettings', () => {
  test.each([true, false])('寫出可被 parseSettings 讀回：%s', (value) => {
    expect(parseSettings(serializeSettings({ onboardingCompleted: value }))).toEqual({ onboardingCompleted: value });
  });

  test('內容是只有 version 與 onboardingCompleted 的 JSON 物件，UTF-8 無 BOM', () => {
    const text = serializeSettings({ onboardingCompleted: true });
    expect(JSON.parse(text)).toEqual({ version: 1, onboardingCompleted: true });
    expect(text.charCodeAt(0)).not.toBe(0xfeff);
  });
});
