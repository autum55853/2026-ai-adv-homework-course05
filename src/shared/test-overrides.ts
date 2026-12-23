// 測試用覆寫的判斷集中在這個純函式（Issue #10「測試目錄與驗收測試契約」）。
// main process 只負責傳入 app.isPackaged 與 process.env，依回傳值行動，不另寫判斷。

export type TestFault = 'maplog-delete-prev' | 'maplog-rename';

export interface TestOverrides {
  userDataDir: string | null;
  faults: TestFault[];
}

const KNOWN_FAULTS: readonly TestFault[] = ['maplog-delete-prev', 'maplog-rename'];

function isKnownFault(value: string): value is TestFault {
  return (KNOWN_FAULTS as readonly string[]).includes(value);
}

export function testOverrides(
  isPackaged: boolean,
  env: Record<string, string | undefined>,
): TestOverrides {
  // 打包版本一律不覆寫 userData、不注入故障，不論環境變數為何。
  if (isPackaged) return { userDataDir: null, faults: [] };

  const dir = env.HUNGER_TEST_USER_DATA_DIR;
  const userDataDir = dir !== undefined && dir !== '' ? dir : null;

  const faults: TestFault[] = [];
  for (const part of (env.HUNGER_TEST_FAULTS ?? '').split(',')) {
    const fault = part.trim();
    if (isKnownFault(fault) && !faults.includes(fault)) faults.push(fault);
  }
  return { userDataDir, faults };
}
