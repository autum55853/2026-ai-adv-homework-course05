import { describe, expect, test, vi } from 'vitest';
import { createMealService } from '../../src/shared/meal-service';
import type { MealsFilePort, ReadOutcome } from '../../src/shared/meal-service';
import { serializeMeals } from '../../src/shared/meals';
import { serializeSettings } from '../../src/shared/settings';
import type { Meal } from '../../src/shared/hunger-api';

const SUBWAY: Meal = { id: 'm-0001', name: 'Subway', periods: ['lunch'], createdAt: '2026-12-25T12:00:00+08:00' };

interface SetupOptions {
  writeError?: Error;
  // 設定檔的讀取結果；預設「不存在」＝引導未完成
  settings?: ReadOutcome;
  settingsWriteError?: Error;
}

function setup(outcome: ReadOutcome, options: SetupOptions = {}) {
  const writes: string[] = [];
  const settingsWrites: string[] = [];
  // 兩個檔案寫入的先後順序
  const order: string[] = [];
  const file: MealsFilePort = {
    read: vi.fn(async () => outcome),
    write: vi.fn(async (content: string) => {
      if (options.writeError) throw options.writeError;
      order.push('meals');
      writes.push(content);
    }),
  };
  const settings: MealsFilePort = {
    read: vi.fn(async () => options.settings ?? MISSING),
    write: vi.fn(async (content: string) => {
      if (options.settingsWriteError) throw options.settingsWriteError;
      order.push('settings');
      settingsWrites.push(content);
    }),
  };
  let counter = 0;
  const service = createMealService({
    file,
    settings,
    newId: () => `id-${(counter += 1)}`,
    now: () => `2026-12-29T10:00:0${counter}+08:00`,
  });
  return { service, file, settings, writes, settingsWrites, order };
}

const MISSING: ReadOutcome = { kind: 'missing' };
const withMeals = (...meals: Meal[]): ReadOutcome => ({ kind: 'content', text: serializeMeals(meals) });
const COMPLETED: ReadOutcome = { kind: 'content', text: serializeSettings({ onboardingCompleted: true }) };
// 設定檔不存在、不會被寫入的假設定檔（不關心設定檔的測試用）
const NO_SETTINGS: MealsFilePort = { read: async () => MISSING, write: async () => undefined };
const NOT_COMPLETED: ReadOutcome ={ kind: 'content', text: serializeSettings({ onboardingCompleted: false }) };

describe('getInitialState', () => {
  test('檔案不存在（ENOENT）且引導未完成：視為第一次使用，以空餐點庫開啟，不寫檔', async () => {
    const { service, writes, settingsWrites } = setup(MISSING);
    expect(await service.getInitialState()).toEqual({ ok: true, meals: { status: 'ok', meals: [] }, onboardingCompleted: false });
    expect(writes).toEqual([]);
    expect(settingsWrites).toEqual([]);
  });

  test('合法的檔案：回傳依檔案順序的餐點', async () => {
    const { service } = setup(withMeals(SUBWAY));
    expect(await service.getInitialState()).toEqual({ ok: true, meals: { status: 'ok', meals: [SUBWAY] }, onboardingCompleted: false });
  });

  test('其他讀檔錯誤：unreadable，不當成不存在', async () => {
    const { service } = setup({ kind: 'error' });
    expect(await service.getInitialState()).toEqual({ ok: true, meals: { status: 'unreadable' }, onboardingCompleted: false });
  });

  test('內容損毀（非 JSON）：unreadable', async () => {
    const { service } = setup({ kind: 'content', text: '這不是 JSON' });
    expect(await service.getInitialState()).toEqual({ ok: true, meals: { status: 'unreadable' }, onboardingCompleted: false });
  });

  test('任一筆不符 schema：unreadable', async () => {
    const text = JSON.stringify({ version: 1, meals: [{ ...SUBWAY, periods: ['brunch'] }] });
    const { service } = setup({ kind: 'content', text });
    expect(await service.getInitialState()).toEqual({ ok: true, meals: { status: 'unreadable' }, onboardingCompleted: false });
  });

  test('只在啟動時讀一次檔案', async () => {
    const { service, file, settings } = setup(MISSING);
    await service.getInitialState();
    await service.getInitialState();
    expect(file.read).toHaveBeenCalledTimes(1);
    expect(settings.read).toHaveBeenCalledTimes(1);
  });
});

describe('第一次使用的判斷（只依引導是否已完成，Issue #21、SEC-D #6）', () => {
  test('設定檔記為已完成、餐點庫檔存在：回傳 onboardingCompleted true', async () => {
    const { service } = setup(withMeals(SUBWAY), { settings: COMPLETED });
    expect(await service.getInitialState()).toEqual({ ok: true, meals: { status: 'ok', meals: [SUBWAY] }, onboardingCompleted: true });
  });

  test('設定檔記為未完成：onboardingCompleted false', async () => {
    const { service } = setup(withMeals(SUBWAY), { settings: NOT_COMPLETED });
    expect(await service.getInitialState()).toMatchObject({ ok: true, onboardingCompleted: false });
  });

  test.each([
    ['非 JSON', { kind: 'content', text: '{"onboardingCompleted": tru' } as ReadOutcome],
    ['合法 JSON 但不是物件', { kind: 'content', text: '[]' } as ReadOutcome],
    ['不符 schema', { kind: 'content', text: '{"version":1,"onboardingCompleted":"yes"}' } as ReadOutcome],
    ['讀檔錯誤（例如同名資料夾）', { kind: 'error' } as ReadOutcome],
  ])('設定檔%s：視為引導未完成；餐點庫檔不存在時仍是第一次使用', async (_title, settings) => {
    const { service } = setup(MISSING, { settings });
    expect(await service.getInitialState()).toEqual({ ok: true, meals: { status: 'ok', meals: [] }, onboardingCompleted: false });
  });

  test('設定檔損毀、餐點庫正常：不影響餐點庫', async () => {
    const { service, writes, settingsWrites } = setup(withMeals(SUBWAY), { settings: { kind: 'content', text: '{{{' } });
    expect(await service.getInitialState()).toEqual({ ok: true, meals: { status: 'ok', meals: [SUBWAY] }, onboardingCompleted: false });
    expect(writes).toEqual([]);
    expect(settingsWrites).toEqual([]);
  });

  test('引導已完成、餐點庫檔不存在（ENOENT）：missing，不以空餐點庫開啟', async () => {
    const { service, writes, settingsWrites } = setup(MISSING, { settings: COMPLETED });
    expect(await service.getInitialState()).toEqual({ ok: true, meals: { status: 'missing' }, onboardingCompleted: true });
    expect(writes).toEqual([]);
    expect(settingsWrites).toEqual([]);
  });

  test('設定檔損毀、餐點庫讀不到（非 ENOENT）：unreadable，不當成第一次使用', async () => {
    const { service } = setup({ kind: 'error' }, { settings: { kind: 'content', text: '{{{' } });
    expect(await service.getInitialState()).toEqual({ ok: true, meals: { status: 'unreadable' }, onboardingCompleted: false });
  });

  test('引導已完成、餐點庫讀不到：unreadable', async () => {
    const { service } = setup({ kind: 'error' }, { settings: COMPLETED });
    expect(await service.getInitialState()).toEqual({ ok: true, meals: { status: 'unreadable' }, onboardingCompleted: true });
  });
});

describe('completeOnboarding', () => {
  test('餐點庫檔已存在（引導未完成）：只寫設定檔 { version: 1, onboardingCompleted: true }，不動餐點庫檔', async () => {
    const { service, writes, settingsWrites } = setup(withMeals(), { settings: { kind: 'content', text: '[]' } });
    expect(await service.completeOnboarding([])).toEqual({ ok: true });
    expect(writes).toEqual([]);
    expect(settingsWrites).toHaveLength(1);
    expect(JSON.parse(settingsWrites[0])).toEqual({ version: 1, onboardingCompleted: true });
    expect(await service.getInitialState()).toMatchObject({ ok: true, onboardingCompleted: true });
  });

  test('第一次使用、餐點庫檔還不存在：先建立空餐點庫檔、再寫設定檔，重開後不會變成「找不到餐點資料」', async () => {
    const { service, writes, settingsWrites, order } = setup(MISSING);
    expect(await service.completeOnboarding([])).toEqual({ ok: true });
    expect(order).toEqual(['meals', 'settings']);
    expect(JSON.parse(writes[0])).toEqual({ version: 1, meals: [] });
    expect(JSON.parse(settingsWrites[0])).toEqual({ version: 1, onboardingCompleted: true });
  });

  test('空餐點庫檔只建立一次：完成後再新增餐點，照常寫入', async () => {
    const { service, writes } = setup(MISSING);
    await service.completeOnboarding([]);
    expect((await service.addMeal(['牛肉麵', ['lunch']])).ok).toBe(true);
    expect(writes).toHaveLength(2);
    expect(JSON.parse(writes[1]).meals).toHaveLength(1);
  });

  test('已經是完成狀態：不重寫任何檔案', async () => {
    const { service, writes, settingsWrites } = setup(withMeals(SUBWAY), { settings: COMPLETED });
    expect(await service.completeOnboarding([])).toEqual({ ok: true });
    expect(writes).toEqual([]);
    expect(settingsWrites).toEqual([]);
  });

  test('連按兩次：第二次不重寫', async () => {
    const { service, settingsWrites } = setup(withMeals(SUBWAY));
    await Promise.all([service.completeOnboarding([]), service.completeOnboarding([])]);
    expect(settingsWrites).toHaveLength(1);
  });

  test('第一次使用時新增了餐點：餐點庫檔已建立，完成引導不再重建（不覆蓋餐點）', async () => {
    const { service, writes } = setup(MISSING);
    await service.addMeal(['牛肉麵', ['lunch']]);
    await service.completeOnboarding([]);
    expect(writes).toHaveLength(1);
  });

  test.each([
    ['有一個參數', ['x']],
    ['參數不是陣列', undefined],
    ['參數是物件', {}],
  ])('%s：invalid-input，不寫檔', async (_title, args) => {
    const { service, writes, settingsWrites } = setup(MISSING);
    expect(await service.completeOnboarding(args)).toEqual({ ok: false, error: 'invalid-input' });
    expect(writes).toEqual([]);
    expect(settingsWrites).toEqual([]);
  });

  test.each([
    ['unreadable', { kind: 'error' } as ReadOutcome, undefined],
    ['missing（引導已完成、餐點庫檔不存在）', MISSING, COMPLETED],
  ])('讀取失敗狀態（%s）：locked，不寫任何檔案；locked 最優先、不解析參數', async (_title, outcome, settings) => {
    const { service, writes, settingsWrites } = setup(outcome, { settings });
    expect(await service.completeOnboarding([])).toEqual({ ok: false, error: 'locked' });
    expect(await service.completeOnboarding(['x'])).toEqual({ ok: false, error: 'locked' });
    expect(writes).toEqual([]);
    expect(settingsWrites).toEqual([]);
  });

  test('設定檔寫入失敗：write-failed，不洩漏錯誤訊息，狀態維持未完成，可以再試一次', async () => {
    let fail = true;
    const settingsWrites: string[] = [];
    const service = createMealService({
      file: { read: async () => withMeals(), write: async () => undefined },
      settings: {
        read: async () => MISSING,
        write: async (content) => {
          if (fail) throw new Error('EPERM: C:\\secret\\path');
          settingsWrites.push(content);
        },
      },
      newId: () => 'id-x',
      now: () => '2026-12-29T10:00:00+08:00',
    });
    const failed = await service.completeOnboarding([]);
    expect(failed).toEqual({ ok: false, error: 'write-failed' });
    expect(JSON.stringify(failed)).not.toContain('EPERM');
    expect(await service.getInitialState()).toMatchObject({ onboardingCompleted: false });
    fail = false;
    expect(await service.completeOnboarding([])).toEqual({ ok: true });
    expect(settingsWrites).toHaveLength(1);
  });

  test('建立空餐點庫檔失敗：write-failed，不寫設定檔（不會變成「已完成卻沒有餐點庫」）', async () => {
    const { service, settingsWrites } = setup(MISSING, { writeError: new Error('disk full') });
    expect(await service.completeOnboarding([])).toEqual({ ok: false, error: 'write-failed' });
    expect(settingsWrites).toEqual([]);
    expect(await service.getInitialState()).toMatchObject({ meals: { status: 'ok', meals: [] }, onboardingCompleted: false });
  });

  test('建立空餐點庫檔成功、設定檔寫入失敗：之後重試不會再重建餐點庫檔', async () => {
    let fail = true;
    const mealWrites: string[] = [];
    const service = createMealService({
      file: { read: async () => MISSING, write: async (content) => void mealWrites.push(content) },
      settings: {
        read: async () => MISSING,
        write: async () => {
          if (fail) throw new Error('rename failed');
        },
      },
      newId: () => 'id-x',
      now: () => '2026-12-29T10:00:00+08:00',
    });
    expect(await service.completeOnboarding([])).toEqual({ ok: false, error: 'write-failed' });
    fail = false;
    expect(await service.completeOnboarding([])).toEqual({ ok: true });
    expect(mealWrites).toHaveLength(1);
  });
});

describe('whenIdle（關閉 App 前等寫入佇列清空）', () => {
  // 可手動放行的寫入：模擬 Windows 上較慢的寫檔
  function slowSettings() {
    const release: Array<() => void> = [];
    const written: string[] = [];
    const settings: MealsFilePort = {
      read: async () => MISSING,
      write: (content) =>
        new Promise<void>((resolve) => {
          release.push(() => {
            written.push(content);
            resolve();
          });
        }),
    };
    return { settings, release, written };
  }

  test('沒有進行中的寫入：立刻完成', async () => {
    const { service } = setup(withMeals(SUBWAY));
    await expect(service.whenIdle()).resolves.toBeUndefined();
  });

  test('寫入進行中：等到寫入完成才完成', async () => {
    const { settings, release, written } = slowSettings();
    const service = createMealService({
      file: { read: async () => withMeals(), write: async () => undefined },
      settings,
      newId: () => 'id-x',
      now: () => '2026-12-29T10:00:00+08:00',
    });
    const pending = service.completeOnboarding([]);
    await vi.waitFor(() => expect(release).toHaveLength(1));

    let idle = false;
    const waiting = service.whenIdle().then(() => {
      idle = true;
    });
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(idle).toBe(false);
    expect(written).toEqual([]);

    release[0]();
    await waiting;
    expect(idle).toBe(true);
    expect(written).toHaveLength(1);
    expect(await pending).toEqual({ ok: true });
  });

  test('等待期間又排進新的寫入：連新的一併等完', async () => {
    const mealWrites: string[] = [];
    const releases: Array<() => void> = [];
    const service = createMealService({
      file: {
        read: async () => withMeals(),
        write: (content) =>
          new Promise<void>((resolve) => {
            releases.push(() => {
              mealWrites.push(content);
              resolve();
            });
          }),
      },
      settings: NO_SETTINGS,
      newId: () => 'id-x',
      now: () => '2026-12-29T10:00:00+08:00',
    });
    void service.addMeal(['牛肉麵', ['lunch']]);
    await vi.waitFor(() => expect(releases).toHaveLength(1));
    const waiting = service.whenIdle();
    void service.addMeal(['滷肉飯', ['lunch']]); // 等待中才排進來
    releases[0]();
    await vi.waitFor(() => expect(releases).toHaveLength(2));
    releases[1]();
    await waiting;
    expect(mealWrites).toHaveLength(2);
  });

  test('寫入失敗也算完成（不丟例外）', async () => {
    const { service } = setup(MISSING, { settingsWriteError: new Error('disk full') });
    void service.completeOnboarding([]);
    await expect(service.whenIdle()).resolves.toBeUndefined();
  });
});

describe('addMeal 成功', () => {
  test('新增接在陣列尾端、trim 名稱、時段依固定順序，id 與時間由 main 產生', async () => {
    const { service, writes } = setup(withMeals(SUBWAY));
    const result = await service.addMeal([' 牛肉麵 ', ['dinner', 'lunch']]);
    expect(result).toEqual({
      ok: true,
      meal: { id: 'id-1', name: '牛肉麵', periods: ['lunch', 'dinner'], createdAt: '2026-12-29T10:00:01+08:00' },
    });
    expect(writes).toHaveLength(1);
    expect(JSON.parse(writes[0]).meals.map((meal: Meal) => meal.name)).toEqual(['Subway', '牛肉麵']);
  });

  test('保留使用者輸入的寫法（不寫入比對鍵、不轉全形半形）', async () => {
    const { service, writes } = setup(MISSING);
    await service.addMeal([' Ｓｕｂｗａｙ ', ['lunch']]);
    expect(JSON.parse(writes[0]).meals[0].name).toBe('Ｓｕｂｗａｙ');
    expect(writes[0]).not.toContain('subway');
  });

  test('寫入成功後，下一次 getInitialState 看得到新餐點', async () => {
    const { service } = setup(MISSING);
    await service.addMeal(['蛋餅', ['breakfast']]);
    const state = await service.getInitialState();
    expect(state).toMatchObject({ ok: true, meals: { status: 'ok', meals: [{ name: '蛋餅' }] } });
  });

  test('同時送出兩個新增：依序處理，不互相覆蓋', async () => {
    const { service, writes } = setup(MISSING);
    const [a, b] = await Promise.all([service.addMeal(['蛋餅', ['breakfast']]), service.addMeal(['飯糰', ['breakfast']])]);
    expect(a.ok && b.ok).toBe(true);
    expect(JSON.parse(writes[1]).meals.map((meal: Meal) => meal.name)).toEqual(['蛋餅', '飯糰']);
  });

  test('同時送出兩個同名的新增：第二個回報 duplicate-name', async () => {
    const { service, writes } = setup(MISSING);
    const [a, b] = await Promise.all([service.addMeal(['Subway', ['lunch']]), service.addMeal(['ＳＵＢＷＡＹ', ['lunch']])]);
    expect(a.ok).toBe(true);
    expect(b).toEqual({ ok: false, error: 'duplicate-name' });
    expect(writes).toHaveLength(1);
  });
});

describe('addMeal 拒絕（main 端重新驗證，不寫檔）', () => {
  test.each([
    ['空名稱', ['', ['lunch']]],
    ['只有空白的名稱', ['   ', ['lunch']]],
    ['9 個字', ['招牌紅燒半筋半肉麵', ['lunch']]],
    ['UTF-16 長度 65', [`a${'́'.repeat(64)}`, ['lunch']]],
    ['未知時段值', ['牛肉麵', ['brunch']]],
    ['空時段陣列', ['牛肉麵', []]],
    ['已知與未知時段混合', ['牛肉麵', ['lunch', 'brunch']]],
    ['重複時段', ['牛肉麵', ['lunch', 'lunch']]],
    ['時段不是陣列', ['牛肉麵', 'lunch']],
    ['時段為 null', ['牛肉麵', null]],
    ['名稱不是字串', [12345, ['lunch']]],
    ['名稱為 null', [null, ['lunch']]],
    ['名稱為物件', [{ name: '牛肉麵' }, ['lunch']]],
    ['少一個參數', ['牛肉麵']],
    ['多一個參數', ['牛肉麵', ['lunch'], 'extra']],
    ['沒有參數', []],
    ['參數不是陣列', '牛肉麵'],
    ['參數是 undefined', undefined],
    ['參數是物件', { name: '牛肉麵', periods: ['lunch'] }],
  ])('%s：invalid-input', async (_title, args) => {
    const { service, writes } = setup(withMeals(SUBWAY));
    expect(await service.addMeal(args)).toEqual({ ok: false, error: 'invalid-input' });
    expect(writes).toEqual([]);
  });

  test.each(['SUBWAY', 'subway', 'ＳＵＢＷＡＹ', 'ｓｕｂｗａｙ', '  Subway  ', '　Ｓｕｂｗａｙ　'])('與既有名稱同名（%s）：duplicate-name', async (name) => {
    const { service, writes } = setup(withMeals(SUBWAY));
    expect(await service.addMeal([name, ['dinner']])).toEqual({ ok: false, error: 'duplicate-name' });
    expect(writes).toEqual([]);
  });

  test('不在全形對映範圍的 ① 與 1 不同名，可新增', async () => {
    const { service } = setup(withMeals({ ...SUBWAY, name: '1' }));
    expect((await service.addMeal(['①', ['lunch']])).ok).toBe(true);
  });
});

describe('讀取失敗狀態（locked）', () => {
  test.each([
    ['其他讀檔錯誤', { kind: 'error' } as ReadOutcome],
    ['內容損毀', { kind: 'content', text: '{{{' } as ReadOutcome],
  ])('%s：合法的新增也回傳 locked，不寫檔，狀態維持 unreadable', async (_title, outcome) => {
    const { service, writes } = setup(outcome);
    expect(await service.addMeal(['牛肉麵', ['lunch']])).toEqual({ ok: false, error: 'locked' });
    expect(writes).toEqual([]);
    expect(await service.getInitialState()).toEqual({ ok: true, meals: { status: 'unreadable' }, onboardingCompleted: false });
  });

  test('locked 最優先：不合法的參數也回傳 locked，不解析參數', async () => {
    const { service, writes } = setup({ kind: 'error' });
    expect(await service.addMeal(undefined)).toEqual({ ok: false, error: 'locked' });
    expect(await service.addMeal(['', []])).toEqual({ ok: false, error: 'locked' });
    expect(writes).toEqual([]);
  });
});

describe('寫入失敗', () => {
  test('回報 write-failed，記憶體狀態不變、不洩漏錯誤訊息', async () => {
    const { service } = setup(withMeals(SUBWAY), { writeError: new Error('EPERM: C:\\secret\\path') });
    const result = await service.addMeal(['牛肉麵', ['lunch']]);
    expect(result).toEqual({ ok: false, error: 'write-failed' });
    expect(JSON.stringify(result)).not.toContain('EPERM');
    expect(await service.getInitialState()).toEqual({ ok: true, meals: { status: 'ok', meals: [SUBWAY] }, onboardingCompleted: false });
  });

  test('失敗之後下一個新增照常處理（佇列不被卡住）', async () => {
    const outcome = withMeals(SUBWAY);
    let fail = true;
    const file: MealsFilePort = {
      read: async () => outcome,
      write: async () => {
        if (fail) throw new Error('rename failed');
      },
    };
    const service = createMealService({ file, settings: NO_SETTINGS, newId: () => 'id-x', now: () => '2026-12-29T10:00:00+08:00' });
    expect(await service.addMeal(['牛肉麵', ['lunch']])).toEqual({ ok: false, error: 'write-failed' });
    fail = false;
    expect((await service.addMeal(['牛肉麵', ['lunch']])).ok).toBe(true);
  });
});

test('處理中途出現非預期的例外：該次請求失敗，後面排隊的請求照常處理', async () => {
  const file: MealsFilePort = { read: async () => MISSING, write: async () => undefined };
  let broken = true;
  const service = createMealService({
    file,
    settings: NO_SETTINGS,
    newId: () => {
      if (broken) throw new Error('id generator failed');
      return 'id-ok';
    },
    now: () => '2026-12-29T10:00:00+08:00',
  });
  await expect(service.addMeal(['牛肉麵', ['lunch']])).rejects.toThrow('id generator failed');
  broken = false;
  expect((await service.addMeal(['牛肉麵', ['lunch']])).ok).toBe(true);
});

// editMeal（#16）與 deleteMeal（#17）的測試共用的固定餐點
const BURGER: Meal = { id: 'm-0002', name: '漢堡王', periods: ['lunch', 'dinner'], createdAt: '2026-12-25T13:00:00+08:00' };
const DUMPLING: Meal = { id: 'm-0003', name: '鍋貼', periods: ['dinner'], createdAt: '2026-12-25T14:00:00+08:00' };

// ---------- deleteMeal（#17，契約 §3.3 B4、§3.1.2；Issue #17 AC-9） ----------

describe('deleteMeal 成功', () => {
  test('從整個餐點庫移除（所有時段一起），其餘餐點與順序不變，整份原子寫入', async () => {
    const { service, writes } = setup(withMeals(SUBWAY, BURGER, DUMPLING));
    expect(await service.deleteMeal(['m-0002'])).toEqual({ ok: true });
    expect(writes).toHaveLength(1);
    expect(JSON.parse(writes[0])).toEqual({ version: 1, meals: [SUBWAY, DUMPLING] });
    expect(writes[0]).toBe(serializeMeals([SUBWAY, DUMPLING]));
  });

  test('寫入成功後，下一次 getInitialState 看不到該餐點', async () => {
    const { service } = setup(withMeals(SUBWAY, BURGER));
    await service.deleteMeal(['m-0002']);
    expect(await service.getInitialState()).toEqual({ ok: true, meals: { status: 'ok', meals: [SUBWAY] }, onboardingCompleted: false });
  });

  test('可以刪到空餐點庫', async () => {
    const { service, writes } = setup(withMeals(SUBWAY));
    expect(await service.deleteMeal(['m-0001'])).toEqual({ ok: true });
    expect(JSON.parse(writes[0])).toEqual({ version: 1, meals: [] });
  });

  test('刪除後同一個名稱可以重新新增（比對只看現存餐點）', async () => {
    const { service } = setup(withMeals(SUBWAY));
    await service.deleteMeal(['m-0001']);
    expect((await service.addMeal(['Subway', ['lunch']])).ok).toBe(true);
  });

  test('同一個 id 刪第二次：not-found，不再寫檔', async () => {
    const { service, writes } = setup(withMeals(SUBWAY, BURGER));
    const [a, b] = await Promise.all([service.deleteMeal(['m-0002']), service.deleteMeal(['m-0002'])]);
    expect(a).toEqual({ ok: true });
    expect(b).toEqual({ ok: false, error: 'not-found' });
    expect(writes).toHaveLength(1);
  });

  test('刪除與新增同時送出：依序處理，不互相覆蓋', async () => {
    const { service, writes } = setup(withMeals(SUBWAY, BURGER));
    const [deleted, added] = await Promise.all([service.deleteMeal(['m-0002']), service.addMeal(['蛋餅', ['breakfast']])]);
    expect(deleted.ok && added.ok).toBe(true);
    expect(JSON.parse(writes[1]).meals.map((meal: Meal) => meal.name)).toEqual(['Subway', '蛋餅']);
  });
});

describe('deleteMeal 拒絕（main 端重新驗證，不寫檔）', () => {
  test.each([
    ['不存在的 id', ['no-such-meal-id']],
    ['空字串', ['']],
    ['既有 id 加字尾', ['m-0002-x']],
    ['既有 id 的大小寫不同', ['M-0002']],
  ])('%s：not-found', async (_title, args) => {
    const { service, writes } = setup(withMeals(SUBWAY, BURGER));
    expect(await service.deleteMeal(args)).toEqual({ ok: false, error: 'not-found' });
    expect(writes).toEqual([]);
  });

  test.each([
    ['null', [null]],
    ['undefined', [undefined]],
    ['物件', [{ id: 'm-0002' }]],
    ['陣列', [['m-0002']]],
    ['布林值', [true]],
    ['數字', [2]],
    ['少一個參數', []],
    ['多一個參數', ['m-0002', 'extra']],
    ['參數不是陣列', 'm-0002'],
    ['參數是 undefined', undefined],
    ['參數是物件', { id: 'm-0002' }],
  ])('%s：invalid-input', async (_title, args) => {
    const { service, writes } = setup(withMeals(SUBWAY, BURGER));
    expect(await service.deleteMeal(args)).toEqual({ ok: false, error: 'invalid-input' });
    expect(writes).toEqual([]);
    expect(await service.getInitialState()).toEqual({ ok: true, meals: { status: 'ok', meals: [SUBWAY, BURGER] }, onboardingCompleted: false });
  });

  test('讀取失敗狀態：合法的 id 也回傳 locked；locked 最優先，不合法的參數也是 locked；不寫檔', async () => {
    const { service, writes } = setup({ kind: 'error' });
    expect(await service.deleteMeal(['m-0002'])).toEqual({ ok: false, error: 'locked' });
    expect(await service.deleteMeal(undefined)).toEqual({ ok: false, error: 'locked' });
    expect(await service.deleteMeal([null])).toEqual({ ok: false, error: 'locked' });
    expect(writes).toEqual([]);
    expect(await service.getInitialState()).toEqual({ ok: true, meals: { status: 'unreadable' }, onboardingCompleted: false });
  });
});

describe('deleteMeal 寫入失敗', () => {
  test('回報 write-failed，記憶體狀態不變、不洩漏錯誤訊息；之後可重試成功', async () => {
    const outcome = withMeals(SUBWAY, BURGER);
    let fail = true;
    const file: MealsFilePort = {
      read: async () => outcome,
      write: async () => {
        if (fail) throw new Error('EPERM: C:\\secret\\path');
      },
    };
    const service = createMealService({ file, settings: NO_SETTINGS, newId: () => 'id-x', now: () => '2026-12-29T10:00:00+08:00' });
    const failed = await service.deleteMeal(['m-0002']);
    expect(failed).toEqual({ ok: false, error: 'write-failed' });
    expect(JSON.stringify(failed)).not.toContain('EPERM');
    expect(await service.getInitialState()).toEqual({ ok: true, meals: { status: 'ok', meals: [SUBWAY, BURGER] }, onboardingCompleted: false });

    fail = false;
    expect(await service.deleteMeal(['m-0002'])).toEqual({ ok: true });
    expect(await service.getInitialState()).toEqual({ ok: true, meals: { status: 'ok', meals: [SUBWAY] }, onboardingCompleted: false });
  });
});

// ---------- editMeal（#16，契約 §3.3 B2） ----------

describe('editMeal 成功', () => {
  test('改名與時段：id、建立時間與陣列位置不變，名稱 trim、時段依固定順序', async () => {
    const { service, writes } = setup(withMeals(SUBWAY, BURGER, DUMPLING));
    const result = await service.editMeal([BURGER.id, ' 起司漢堡 ', ['latenight', 'breakfast']]);
    const edited = { id: 'm-0002', name: '起司漢堡', periods: ['breakfast', 'latenight'], createdAt: BURGER.createdAt };
    expect(result).toEqual({ ok: true, meal: edited });
    expect(writes).toHaveLength(1);
    expect(JSON.parse(writes[0]).meals).toEqual([SUBWAY, edited, DUMPLING]);
  });

  test('寫入成功後，下一次 getInitialState 看得到更新後的餐點', async () => {
    const { service } = setup(withMeals(SUBWAY, BURGER));
    await service.editMeal([BURGER.id, '漢堡', ['lunch']]);
    const state = await service.getInitialState();
    expect(state).toMatchObject({ ok: true, meals: { status: 'ok', meals: [SUBWAY, { id: BURGER.id, name: '漢堡', periods: ['lunch'] }] } });
  });

  test.each(['subway', 'SUBWAY', 'Ｓｕｂｗａｙ', ' Subway '])('只改自己的大小寫、全形或前後空白（%s）不算撞名', async (name) => {
    const { service, writes } = setup(withMeals(SUBWAY, BURGER));
    const result = await service.editMeal([SUBWAY.id, name, ['lunch']]);
    expect(result).toMatchObject({ ok: true, meal: { id: SUBWAY.id, name: name.trim() } });
    expect(writes).toHaveLength(1);
  });

  test('保留使用者輸入的寫法（不寫入比對鍵、不轉全形半形）', async () => {
    const { service, writes } = setup(withMeals(SUBWAY));
    await service.editMeal([SUBWAY.id, 'ｓｕｂｗａｙ', ['lunch']]);
    expect(JSON.parse(writes[0]).meals[0].name).toBe('ｓｕｂｗａｙ');
  });

  test('同時送出兩個編輯：依序處理，不互相覆蓋', async () => {
    const { service, writes } = setup(withMeals(SUBWAY, BURGER));
    const [a, b] = await Promise.all([service.editMeal([SUBWAY.id, '地鐵', ['lunch']]), service.editMeal([BURGER.id, '漢堡', ['lunch']])]);
    expect(a.ok && b.ok).toBe(true);
    expect(JSON.parse(writes[1]).meals.map((meal: Meal) => meal.name)).toEqual(['地鐵', '漢堡']);
  });
});

describe('editMeal 拒絕（main 端重新驗證，不寫檔）', () => {
  test.each([
    ['空名稱', [BURGER.id, '', ['lunch']]],
    ['只有空白的名稱', [BURGER.id, '   ', ['lunch']]],
    ['9 個字', [BURGER.id, '招牌紅燒半筋半肉麵', ['lunch']]],
    ['UTF-16 長度 65', [BURGER.id, `a${'́'.repeat(64)}`, ['lunch']]],
    ['未知時段值', [BURGER.id, '牛肉麵', ['brunch']]],
    ['空時段陣列', [BURGER.id, '牛肉麵', []]],
    ['已知與未知時段混合', [BURGER.id, '牛肉麵', ['lunch', 'brunch']]],
    ['重複時段', [BURGER.id, '牛肉麵', ['lunch', 'lunch']]],
    ['時段不是陣列', [BURGER.id, '牛肉麵', 'lunch']],
    ['時段為 null', [BURGER.id, '牛肉麵', null]],
    ['名稱不是字串', [BURGER.id, 12345, ['lunch']]],
    ['名稱為物件', [BURGER.id, { toString: () => '牛肉麵' }, ['lunch']]],
    ['id 為 null', [null, '牛肉麵', ['lunch']]],
    ['id 為 undefined', [undefined, '牛肉麵', ['lunch']]],
    ['id 為數字', [2, '牛肉麵', ['lunch']]],
    ['id 為物件', [{ id: BURGER.id }, '牛肉麵', ['lunch']]],
    ['少一個參數', [BURGER.id, '牛肉麵']],
    ['多一個參數', [BURGER.id, '牛肉麵', ['lunch'], 'extra']],
    ['沒有參數', []],
    ['參數不是陣列', BURGER.id],
    ['參數是 undefined', undefined],
  ])('%s：invalid-input', async (_title, args) => {
    const { service, writes } = setup(withMeals(SUBWAY, BURGER));
    expect(await service.editMeal(args)).toEqual({ ok: false, error: 'invalid-input' });
    expect(writes).toEqual([]);
  });

  test.each([['空字串', ''], ['不存在的 id', 'no-such-meal-id'], ['既有 id 加字尾', `${BURGER.id}-x`]])('%s：not-found', async (_title, id) => {
    const { service, writes } = setup(withMeals(SUBWAY, BURGER));
    expect(await service.editMeal([id, '牛肉麵', ['lunch']])).toEqual({ ok: false, error: 'not-found' });
    expect(writes).toEqual([]);
  });

  test.each(['SUBWAY', 'subway', 'ＳＵＢＷＡＹ', 'ｓｕｂｗａｙ', '  Subway  ', '　Ｓｕｂｗａｙ　'])('與另一筆同名（%s）：duplicate-name，不分時段', async (name) => {
    const { service, writes } = setup(withMeals(SUBWAY, DUMPLING));
    expect(await service.editMeal([DUMPLING.id, name, ['dinner']])).toEqual({ ok: false, error: 'duplicate-name' });
    expect(writes).toEqual([]);
  });

  test('參數不合規優先於 id 不存在，id 不存在優先於同名', async () => {
    const { service } = setup(withMeals(SUBWAY));
    expect(await service.editMeal(['no-such-meal-id', '', ['lunch']])).toEqual({ ok: false, error: 'invalid-input' });
    expect(await service.editMeal(['no-such-meal-id', 'Subway', ['lunch']])).toEqual({ ok: false, error: 'not-found' });
  });
});

describe('editMeal 在讀取失敗狀態與寫入失敗', () => {
  test('locked 最優先：不論參數與 id，不寫檔，狀態維持 unreadable', async () => {
    const { service, writes } = setup({ kind: 'error' });
    expect(await service.editMeal([SUBWAY.id, '牛肉麵', ['lunch']])).toEqual({ ok: false, error: 'locked' });
    expect(await service.editMeal(undefined)).toEqual({ ok: false, error: 'locked' });
    expect(await service.editMeal(['no-such-meal-id', '', []])).toEqual({ ok: false, error: 'locked' });
    expect(writes).toEqual([]);
    expect(await service.getInitialState()).toEqual({ ok: true, meals: { status: 'unreadable' }, onboardingCompleted: false });
  });

  test('寫入失敗：回報 write-failed，記憶體狀態不變、不洩漏錯誤訊息', async () => {
    const { service } = setup(withMeals(SUBWAY), { writeError: new Error('EPERM: C:\\secret\\path') });
    const result = await service.editMeal([SUBWAY.id, '地鐵', ['dinner']]);
    expect(result).toEqual({ ok: false, error: 'write-failed' });
    expect(JSON.stringify(result)).not.toContain('EPERM');
    expect(await service.getInitialState()).toEqual({ ok: true, meals: { status: 'ok', meals: [SUBWAY] }, onboardingCompleted: false });
  });
});

// ---------- updateMealPeriods（#18，契約 §3.3 B3；SEC-C #6、SEC-D #10） ----------

describe('updateMealPeriods 成功', () => {
  test('只改時段：名稱、id、建立時間與陣列位置不變，時段依固定順序', async () => {
    const { service, writes } = setup(withMeals(SUBWAY, BURGER, DUMPLING));
    const result = await service.updateMealPeriods([BURGER.id, ['latenight', 'breakfast']]);
    const updated = { ...BURGER, periods: ['breakfast', 'latenight'] };
    expect(result).toEqual({ ok: true, meal: updated });
    expect(writes).toHaveLength(1);
    expect(JSON.parse(writes[0]).meals).toEqual([SUBWAY, updated, DUMPLING]);
  });

  test('第 3 個以後的參數一律忽略，名稱不變（SEC-D #10）', async () => {
    const { service, writes } = setup(withMeals(SUBWAY, BURGER));
    for (const extra of [['偷改的名稱'], [{ name: '偷改的名稱' }], ['偷改的名稱', '偷改的名稱'], [null, undefined]]) {
      const result = await service.updateMealPeriods([SUBWAY.id, ['lunch', 'dinner'], ...extra]);
      expect(result).toEqual({ ok: true, meal: { ...SUBWAY, periods: ['lunch', 'dinner'] } });
    }
    expect(writes).toHaveLength(4);
    for (const written of writes) expect(written).not.toContain('偷改的名稱');
  });

  test('寫入成功後，下一次 getInitialState 看得到更新後的餐點', async () => {
    const { service } = setup(withMeals(SUBWAY, BURGER));
    await service.updateMealPeriods([SUBWAY.id, ['dinner']]);
    expect(await service.getInitialState()).toMatchObject({
      ok: true,
      meals: { status: 'ok', meals: [{ ...SUBWAY, periods: ['dinner'] }, BURGER] },
    });
  });

  test('同時送出兩個請求：依序處理，不互相覆蓋', async () => {
    const { service, writes } = setup(withMeals(SUBWAY, BURGER));
    const [a, b] = await Promise.all([service.updateMealPeriods([SUBWAY.id, ['dinner']]), service.updateMealPeriods([BURGER.id, ['lunch']])]);
    expect(a.ok && b.ok).toBe(true);
    expect(JSON.parse(writes[1]).meals.map((meal: Meal) => meal.periods)).toEqual([['dinner'], ['lunch']]);
  });
});

describe('updateMealPeriods 拒絕（main 端重新驗證，不寫檔）', () => {
  test.each([
    ['空時段陣列', [BURGER.id, []]],
    ['未知時段值', [BURGER.id, ['brunch']]],
    ['已知與未知時段混合', [BURGER.id, ['lunch', 'brunch']]],
    ['重複時段', [BURGER.id, ['lunch', 'lunch']]],
    ['時段不是陣列', [BURGER.id, 'lunch']],
    ['時段為 null', [BURGER.id, null]],
    ['時段為 undefined', [BURGER.id, undefined]],
    ['時段含非字串', [BURGER.id, [1, 2]]],
    ['id 為 null', [null, ['lunch']]],
    ['id 為 undefined', [undefined, ['lunch']]],
    ['id 為數字', [2, ['lunch']]],
    ['id 為物件', [{ id: BURGER.id }, ['lunch']]],
    ['id 為陣列', [[BURGER.id], ['lunch']]],
    ['單一物件參數（id、name、periods）', [{ id: BURGER.id, name: '偷改', periods: ['lunch'] }]],
    ['少一個參數', [BURGER.id]],
    ['沒有參數', []],
    ['參數不是陣列', BURGER.id],
    ['參數是 undefined', undefined],
  ])('%s：invalid-input', async (_title, args) => {
    const { service, writes } = setup(withMeals(SUBWAY, BURGER));
    expect(await service.updateMealPeriods(args)).toEqual({ ok: false, error: 'invalid-input' });
    expect(writes).toEqual([]);
  });

  test.each([['空字串', ''], ['不存在的 id', 'no-such-meal-id'], ['既有 id 加字尾', `${BURGER.id}-x`]])('%s：not-found', async (_title, id) => {
    const { service, writes } = setup(withMeals(SUBWAY, BURGER));
    expect(await service.updateMealPeriods([id, ['lunch']])).toEqual({ ok: false, error: 'not-found' });
    expect(writes).toEqual([]);
  });

  test('參數不合規優先於 id 不存在', async () => {
    const { service } = setup(withMeals(SUBWAY));
    expect(await service.updateMealPeriods(['no-such-meal-id', []])).toEqual({ ok: false, error: 'invalid-input' });
  });
});

describe('updateMealPeriods 在讀取失敗狀態與寫入失敗', () => {
  test('locked 最優先：不論參數與 id，不寫檔，狀態維持 unreadable', async () => {
    const { service, writes } = setup({ kind: 'error' });
    expect(await service.updateMealPeriods([SUBWAY.id, ['lunch']])).toEqual({ ok: false, error: 'locked' });
    expect(await service.updateMealPeriods(undefined)).toEqual({ ok: false, error: 'locked' });
    expect(await service.updateMealPeriods(['no-such-meal-id', []])).toEqual({ ok: false, error: 'locked' });
    expect(writes).toEqual([]);
    expect(await service.getInitialState()).toEqual({ ok: true, meals: { status: 'unreadable' }, onboardingCompleted: false });
  });

  test('寫入失敗：回報 write-failed，記憶體狀態不變、不洩漏錯誤訊息', async () => {
    const { service } = setup(withMeals(SUBWAY), { writeError: new Error('EPERM: C:\\secret\\path') });
    const result = await service.updateMealPeriods([SUBWAY.id, ['dinner']]);
    expect(result).toEqual({ ok: false, error: 'write-failed' });
    expect(JSON.stringify(result)).not.toContain('EPERM');
    expect(await service.getInitialState()).toEqual({ ok: true, meals: { status: 'ok', meals: [SUBWAY] }, onboardingCompleted: false });
  });
});
