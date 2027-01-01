# Lessons — an append-only pitfall log

> Format and how-to-fold-in rules: see `40-maintenance.md` §2. Before starting any task, `grep` this file for relevant keywords.
> Trigger a trim pass once this file has more than ~30 un-folded-in entries.

<!-- Example entry (delete this comment block once your first real lesson is added):
## L-001 2026-07-04 tags: env
Context: dispatched a subagent to run the test suite
Pitfall: assumed the command was `npm test` from habit, but this project actually uses `pnpm test:unit` — wasted a full dispatch round
Fix: the canonical test command lives in the "project commands" section of CLAUDE.md; paste it verbatim into the dispatch prompt instead of assuming
-->

## L-001 2026-12-11 tags: review-gate, main-agent
Context: 7 份角色 agent 定義檔送審後，Amber 回覆另一題「不補，照原本的繼續」
Pitfall: 主 agent 把「繼續」解讀為也核准了 agent 內容，未經同意就搬入 `.claude/agents/` 生效；Amber 退回：「我還沒有同意 agent 的內容」
Fix: 審核關卡只認針對該交付物的明確核准（例如「agent 內容同意」）。回覆只針對另一題時，該交付物仍視為待審，必須再問一次，不可推論。

## L-002 2026-12-28 tags: env, rtk, subagent
Context: 資安 subagent 比對 16 份 Issue 修訂前後內文（`diff old new`）
Pitfall: rtk hook 會改寫 `diff`，每一份都顯示「Files are identical」，但兩邊檔案大小明明不同；「有差異」被誤報成「沒有差異」
Fix: 派人比對檔案時明寫用 `rtk proxy diff ...` 或 `git diff --no-index`，並用檔案大小／`cmp` 交叉確認；不可只信 rtk 包裝後的 diff 輸出。

## L-003 2026-12-28 tags: env, sandbox, qa, electron
Context: QA 為 #37 開 feature branch 並實跑 Electron 驗收測試
Pitfall: (1) 沙箱內 `git checkout -b <新分支> origin/main` 只做了一半：工作樹與 index 已換成 origin/main，HEAD 仍停在原分支，`git status` 顯示一堆假的 staged 刪除／修改，容易被誤 commit。(2) 沙箱內跑 `playwright test`（含 `xvfb-run`）會因 `Missing X server or $DISPLAY`、dbus socket `Operation not permitted` 讓 `electron.launch` 失敗，看起來像測試壞了。
Fix: (1) 切分支依既有授權在沙箱外執行 `git switch <分支>` 補完，再用 `git status` 確認乾淨才動工；切完前不要 stage／commit。(2) Electron 整合測試用沙箱外的 `xvfb-run -a npx playwright test <檔>` 執行；失敗訊息出現 X server／dbus 就先判斷是沙箱而不是測試。沙箱外跑 Electron 測試已獲 Amber 核准（2026-12-29），但**每次仍需經權限關卡**，不是全面授權。

## L-004 2026-12-29 tags: qa, pr, ci, workflow
Context: 主 agent 在 #37 QA 時點一完成、資安通過後，立刻為 `feat/37-onboarding-form-focus` 開 PR #48，CI 紅（新測試對骨架 App 必紅），被 Amber 回報「CI失敗」，PR 關閉。
Pitfall: 把「agent 交付後資安通過就開 PR」套用到 QA 時點一。QA 時點一交付的是只會紅的測試，不是可合併的成品；紅燈 PR 合併會讓 main CI 持續紅。
Fix: QA 時點一（`docs/specs/issues/README.md` §4）只 push 分支、Issue 留言、加 `qa-ready`，**不開 PR**；PR 由 Engineer 在同一分支實作完成、測試轉綠、資安通過後才開。開 PR 前先看該分支的 CI 是否預期為綠。

## L-005 2026-12-29 tags: spec, handoff, review-gate
Context: QA→Spec 交棒清單（followups §5.4 B）抄自 Notion「⑥ QA 階段」頁「待 Spec 彙整」，S-04／S-05／S-06／S-08 標「需 Amber 裁決」
Pitfall: 其中多數已在 2026-12-28 以 P-01～P-08 裁決並寫入契約 v3.6／Issue，Notion 清單比 repo 舊一輪；若照單送審，會讓 Amber 重複裁決同一題
Fix: 交棒清單送 Amber 前，先以 repo 查證（followups 裁決表 §3／§4.2、契約修訂紀錄、`gh issue view` 線上內文、`git ls-remote` 分支 SHA），只把真正未決的項目送審，已決者附 file:line 證據勾選。（編號跳過 L-003、L-004：兩者在 `feat/37-onboarding-form-focus`，尚未進 main）

## L-006 2026-12-29 tags: qa, env, rtk, verify
Context: Q-32 helper 自測要貼 vitest 輸出，並盤點六個分支的暫存檔判定
Pitfall: (1) rtk 會包裝 vitest，輸出只剩摘要或 `[RTK:PASSTHROUGH] ... parsing tiers failed`，看不到逐項 ✓／×；(2) followups §6.3 寫「各分支自建判定也要涵蓋非預期檔案」，實際讀程式碼才發現六處都已含 `startsWith('hunger-')` 條件，描述與現況不符
Fix: (1) 要貼逐項結果時用 `rtk proxy npx vitest run <檔> --reporter=verbose`；自測是否真能抓錯，把 helper 暫時換回舊版跑一次，確認全紅再還原；(2) 派工或寫待辦前，先用 `git show <branch>:<path>` 讀實際判定邏輯，不要只憑 grep 到的 `TEMP_FILE_RE` 位置推論行為。

## L-007 2026-12-29 tags: qa, git, rtk
Context: Q-32 第二步，七個分支各 `git merge main` 後本機 commit（commit 結尾要有 Co-Authored-By）
Pitfall: (1) `git merge main` 不帶 `-m` 會產生沒有 trailer 的預設 merge commit，事後想用 `git commit --amend` 補，被 PreToolUse hook 擋下（禁止 amend）；(2) rtk 改寫 `grep` 後輸出被壓成「N matches in M files」摘要，行號與內容殘缺，不能直接拿來定位要改的行
Fix: (1) 一開始就寫 `git merge main -m "Merge branch 'main' into <branch>\n\nCo-Authored-By: ..."`；(2) 要看逐行結果用 `rtk proxy grep -n ...` 或 Read 工具讀檔案；改完用 `git diff --stat` 與逐分支 `playwright test --list` 前後比對確認沒有誤動。

## L-008 2026-12-29 tags: spec, numbering
Context: 在 followups 新增 Spec 提案，要求「接續現有最大 S-xx 編號、不可重號」
Pitfall: followups 裡的 `S-` 有好幾套編號：Spec 待辦 S-01～S-12（含 S-08a／S-08b）、跟著 QA 編號的 S-31a～S-31c、§3 裁決表沿用 decisions 的 S-69／S-71，契約裡也有 decisions 的 S-02、#10 的 S-1～S-3。直接 grep 取最大值會拿到 S-71，接著編 S-72 就跳號而且混到別的編號
Fix: 先看每個 `S-` 編號出現的位置（`rtk proxy grep -noE 'S-[0-9]+[a-z]?'` 再對照章節），只接續「Spec 待辦」那一套（本次是 S-12 → S-13），也確認 repo 其他文件沒用過新編號（`git grep -E '\bS-1[3-9]\b' -- docs ops tests`）。

## L-009 2026-12-29 tags: env, e2e, sandbox, wsl
Context: Engineer 在 WSL sandbox 內跑 `npm run test:integration`（Playwright `_electron`）
Pitfall: `DISPLAY=:0` 雖有值，Electron 仍報 `The platform failed to initialize`（連不到 WSLg 的 X socket）；改用 `xvfb-run` 也失敗，Xvfb 在 sandbox 內無法建立 `/tmp/.tX99-lock`（`-nolock` 只有 root 可用）。三次都紅在「啟動」而不是斷言，容易誤判成實作問題
Fix: 先確認紅燈原因是斷言還是啟動；整合測試在 sandbox 外用 `env -u WAYLAND_DISPLAY -u DISPLAY xvfb-run -a -s "-screen 0 1600x1000x24" npm run test:integration`（只對這個指令關 sandbox，其他指令照常在 sandbox 內）。單元測試、lint、build 不需要顯示。

## L-010 2026-12-29 tags: engineer, e2e, qa-handoff, env
Context: Engineer 做 #12，QA 驗收測試 17 個 e2e 跑完 13 過、4 紅；實作端逐一查證後，4 個紅燈都不是實作錯
Pitfall: 紅燈要分辨四種來源，只看「紅在斷言」不夠：(1) helper 防呆與測試寫法互相衝突（`launchApp({ userDataDir })` 重開 App 被 meals 未給的防呆擋下）；(2) 測試資料自己違反規格（名稱 12 字卻斷言按鈕可按）；(3) 測試手法做不到（`page.evaluate` 不能傳函式當參數；停用按鈕做 `click({ trial: true })` 仍會等到逾時）；(4) 環境差異（Xvfb 沒有視窗管理員時外框＝內容區，`setSize(480, 600)` 後 `innerWidth` 是 480 而不是更小）。Engineer 不能改 `tests/acceptance/`，硬改實作去配合只會做出錯的產品
Fix: 紅燈先看錯誤訊息屬於上述哪一種；把驗收測試複製到 scratchpad（含 `node_modules` symlink 與自己的 playwright config，從專案目錄用 `--config` 執行），只在複製品上修正測試本身的問題，證明「修正後實作會過」，再把原測試的行號、原因與建議改法回報主 agent 轉 QA；複製品不進 repo。

## L-011 2026-12-30 tags: qa, return, e2e, verify
Context: #12 驗收測試 4 項紅燈，Amber 在 Windows 11 副本（`~\hunger-win`）逐項重現後核准退回 QA（Engineer 實作無誤）
Pitfall: 退回原因皆為 QA 測試缺陷，已有實跑證據：(1) `persistence.spec.ts:466` 名稱參數 `{ toString: () => '牛肉麵' }` 含函式，`page.evaluate` 報 `Attempting to serialize unexpected value at position "n.toString"`（AC-13，測試在 callAddMeal 即中斷，沒測到 App）；(2) `persistence.spec.ts:~252、~501` 的 `launchApp({ userDataDir })` 被 `hunger-app.ts:134` 防呆擋下（AC-10、AC-13；466 行改成 `{ foo: 'bar' }` 後 AC-13 走到此處）；(3) `persistence.spec.ts:~320` 填 12 字名稱卻斷言新增按鈕可按，違反名稱上限 8 字（AC-11；App 畫面「目前 25／8」按鈕停用為正確行為）；(4) `add-meal.spec.ts:891-893` 名稱空白時對 `[input, cancel, submit]` 做 `click({ trial: true })`，新增按鈕停用而逾時 30000ms（AC-19，Windows 實跑重現；與視窗大小無關）。另：手動重開後先看到「早餐」是 #11 時段預選行為，不是餐點順序錯，不可當成 Engineer 缺陷的證據
Fix: QA 修測試時一次處理四項並在 Windows 重跑；AC-19 修好後須確認 Windows 上無水平捲軸（Amber 截圖窄版視窗底部出現捲軸，測試尚未跑到該斷言，是否 App 問題待證）；補 Issue 留言新 SHA（須涵蓋 `aead286`）與測試數量。寫測試時：重開 App 要帶 `meals`（或讓 helper 容許 `userDataDir` 重開）、傳進 `page.evaluate` 的參數只用可序列化資料、斷言可按的按鈕前先填合法名稱。

## L-012 2026-12-30 tags: qa, e2e, windows, window, verify
Context: #12 AC-19（窄版新增表單）在 Amber 的 Windows 11 實跑時，視窗處於最大化或貼齊（Snap）狀態，`setSize(480, 600)` 不生效，須手動調整視窗測試才會繼續；WSL Xvfb 完全不會遇到
Pitfall: 測試縮窗前只處理 `isMaximized()` 不夠：Windows 貼齊視窗的 `isMaximized()` 常為 false，`setSize` 可能被忽略或還原，所以狀態輪詢證明不了已脫離貼齊。WSL Xvfb 沒有視窗管理員，視窗行為與 Windows 差異大（外框＝內容區），WSL 綠燈或紅燈都不能代表 Windows。另外重開 App 的測試要用 `launchApp({ userDataDir, mainScreen: false })` 自己補等待步驟，否則被 hunger-app.ts 防呆擋下
Fix: 縮窗前無條件 `setFullScreen(false)`、`unmaximize()`、`restore()`，再 `setBounds` 並輪詢 `getBounds` 到目標尺寸（有逾時與重送上限），最後保留 `getSize` 硬斷言；失敗訊息附「設定前外框」方便判斷是否被貼齊擋住。不可放寬斷言成容差；若 Windows 因 DPI 取整差 1px，回報主 agent 再決定。涉及視窗尺寸的驗收測試，交付時要註明須在 Windows 重跑

## L-013 2026-12-30 tags: engineer, unit-test, windows, verify
Context: #12 PR #58 的 CI（windows-latest）與 Amber 的 Windows 單元測試都紅燈：`tests/unit/main-meals-file.test.ts:69`「目錄本身不存在以外的錯誤（ENOTDIR）：error」得到 `{ kind: 'missing' }`；WSL（Linux）全綠
Pitfall: 測試把「檔案」當資料夾傳給 `createMealsFile`，靠真實檔案系統回 ENOTDIR；Linux 回 ENOTDIR、Windows 回 ENOENT。`src/main/meals-file.ts:37-38` 依契約只把 ENOENT 當 missing，實作無誤，錯在測試依賴作業系統的錯誤碼。WSL 全綠不代表 Windows 綠，目標平台是 Windows，CI windows-latest 才是準
Fix: 要測某個錯誤碼分支，就注入假的 `FileOps`（`readFile` 丟 `{ code: 'ENOTDIR' }`），不要靠真實 fs 製造錯誤；只改測試、不改 src、不放寬斷言（`181c2f1`）。寫或審單元測試時，凡是依賴真實 fs 的錯誤碼、路徑分隔符、大小寫、權限、換行符的，都標為跨平台風險；修完後全域 grep 同類測試只回報、不擅自改（本次殘餘：`main-meals-file.test.ts:61` 的 EISDIR 測試仍用真實 fs，Windows 同樣回 EISDIR，風險低）。

## L-014 2026-12-30 tags: process, stop-loss, qa, spec, retry
Context: 2026-12-26～30 契約批次後的 QA↔Spec 補丁迴圈，以及 #12 AC-19 縮窗測試跨多輪（Q-34、Q-35；`a131ac8`→`453f9b8`）。Amber 2026-12-29 核准停損線（只有改變 App 行為或讓測試無法判定對錯的缺口才擋 Engineer）
Pitfall: 不停往下找邊界情形：每發現一個小缺口就走一整輪（契約升版→資安→驗收→核准→PR→Notion），缺口越補越小，Engineer 遲遲無法開工；AC-19 同一個「Windows 縮不了窗」問題在 WSL 修了又在 Windows 紅，超過硬規則 4（同一問題最多兩輪）仍用同一種方法。WSL 沒有視窗管理員，視窗類測試在 WSL 上怎麼修都無法證明 Windows 會過，反覆在 WSL 調整是浪費
Fix: (1) 發現缺口先分類：會改變 App 行為、或讓測試無法判定對錯 → 擋 Engineer 立刻處理；其餘（測試工具邊界、措辭、標頭待審）→ 只記 followups，不開新一輪契約升版；(2) 同一問題兩輪沒解就換方法、升級模型或問 Amber，第三輪不可沿用原方法；(3) 環境無法驗證的測試（視窗尺寸類），第一輪就請 Amber 在 Windows 實跑取得失敗訊息，不要先在 WSL 猜；(4) 開發中發現新缺口，走退回流程並記本檔，不回頭補整個契約。

## L-015 2026-12-30 tags: engineer, env, e2e, worktree, sandbox
Context: Engineer 在 `hunger-qa` worktree（主 repo 之外的目錄）做 #13；sandbox 只允許寫主 repo 目錄與 `$TMPDIR`，worktree 的 `src/`、`node_modules/`、`.git/worktrees/` 都是唯讀；worktree 的 `node_modules/electron` 沒有 `path.txt` 與 `dist/`（沙盒下載不到），e2e 起不來
Pitfall: (1) `npm run test:unit` 在 worktree 內 `EROFS: mkdir node_modules/.vite-temp`（Vite 載入 config 要寫暫存檔），誤以為專案壞了；(2) 檔案只能用 Write／Edit 工具改，Bash 的 `cp`／`sed -i`／heredoc 都寫不進去；`git commit`、刪檔要把「單一指令」關 sandbox；(3) 以為 e2e 一定跑不了，結果主 repo `node_modules/electron/dist` 其實有 Electron 45.8.2 執行檔
Fix: (1) 單元測試用 `rtk proxy npx vitest run --configLoader runner --coverage --coverage.reportsDirectory=$TMPDIR/cov`（不寫 node_modules、覆蓋率輸出到可寫處；門檻 100% 照常檢查）；(2) 要跑 e2e：在 `$TMPDIR` 開一份工作樹複本（`tar --exclude=./node_modules --exclude=./.git -cf - . | tar -xf - -C <複本>`），複本的 `node_modules` 用符號連結指回 worktree 的各套件，只有 `electron` 連到主 repo 的 `node_modules/electron`（版本須相同），在複本內 `npx electron-vite build`，再用 L-009 的 `env -u WAYLAND_DISPLAY -u DISPLAY xvfb-run -a -s "-screen 0 1600x1000x24" npx playwright test`（只對這個指令關 sandbox）；複本不進 repo，改了 `src/` 要重新複製再 build；(3) 回報時說明「e2e 在複本實跑」與環境差異，不要寫成「未實跑」。注意：WSL 綠燈不代表 Windows（L-012），視窗類測試仍須 Amber 在 Windows 驗證。

## L-016 2026-12-30 tags: engineer, unit-test, react, a11y
Context: #13 減少動畫重轉時，結果朗讀用的 `aria-live` 元素要「先清空再寫入」（契約 §7.5），實作用 `flushSync` 先提交清空；單元測試用 MutationObserver 驗證「DOM 真的先變空」
Pitfall: (1) 在 `act()` 內呼叫的 `flushSync` 不會立即提交（act 把工作延到結束），所以包在 `act` 裡的 `click` 觀察不到中間狀態，MutationObserver 一筆紀錄都沒有，測試紅在「沒變化」；(2) MutationObserver 的 callback 若是空函式，`await` 一讓出，紀錄就被 callback 消耗掉，之後 `takeRecords()` 拿到空陣列，會誤判成沒有變動
Fix: 驗證 `flushSync` 的中間提交時，暫時把 `IS_REACT_ACT_ENVIRONMENT` 設成 false、直接 `element.click()`、`await setTimeout(0)` 讓第二次提交完成再還原旗標；observer 的 callback 自己把紀錄收進陣列，最後再合併 `takeRecords()`。除錯方式：寫一個最小元件重現，不要在整個 App 上猜。

## L-017 2026-12-30 tags: engineer, env, e2e, worktree, deny-rule
Context: Engineer 做 #14，新開 worktree `../hunger-14` 在既有分支 `feat/14-spin-guard` 上實作；要在 worktree 內跑 build 與 e2e，並處理 AC-9 在 Xvfb 的紅燈（L-010 第 4 類）
Pitfall: (1) `git worktree add ../x -b <分支> origin/<分支>` 在本機已有同名分支時失敗（`a branch named ... already exists`），要改成 `git worktree add ../x <分支>`；(2) 新 worktree 沒有 `node_modules`，`ln -s <主 repo>/node_modules node_modules` 可用，但 `.gitignore` 的 `node_modules/` 不涵蓋符號連結，`git status` 會顯示 `?? node_modules`，只能逐檔 `git add <路徑>`，絕不用 `git add -A`；(3) L-015 說要開複本才能跑 e2e，其實把 `npm run build`、`playwright test` 各自當「單一指令」關 sandbox，直接在 worktree 內跑就行，不用複本；(4) L-010 教的「把 `tests/acceptance/e2e` 複製到 scratchpad 改斷言」會被 deny 規則擋下（`cp to ... tests/acceptance/e2e was blocked by a deny rule`，連唯讀的來源也算），不可改用 tar、Read＋Write 等其他方式複製，那是繞過；(5) 每個含 `rtk` 改寫的指令，auto mode 有時回「hook 改了輸入、請原樣再送一次」，照訊息引用的改寫後指令重送一次即可，不要換寫法
Fix: (1)(2)(3) 如上；(4) 驗證「紅燈是測試環境差異、實作沒問題」時，改寫自己的量測腳本（放 scratchpad，`@playwright/test` 靠 scratchpad 內指向主 repo `node_modules` 的符號連結解析，用絕對路徑 import `support/hunger-app` 的 `launchApp`／`closeApp`），斷言對照 Issue 的 AC 文字與契約條文、把 Xvfb 無窗框的差異（`innerWidth` 等於外框寬）改成 `<=`，從 worktree 目錄用 `--config <scratchpad 設定>` 執行；回報時註明這是自寫量測、不是驗收測試複本，並請 Amber 在 Windows 實跑原測試。
Related: #14 AC-9 `not-enough.spec.ts:852` 斷言「視窗縮小後 renderer 的寬度應小於 480」在 Xvfb 只拿到 480（外框＝內容區），與 #12 AC-19 同一類；Windows 外框 480 時內容區較小，預期通過。

## L-018 2026-12-30 tags: engineer, react, focus, unit-test
Context: #14 不足彈窗關閉時把焦點還給觸發元素；沒有觸發元素（開啟 App 時自動跳出）時回到選中的分頁，靠父元件傳進來的 ref 取得
Pitfall: 在 effect 的清理函式裡讀 `fallbackFocusRef.current`：(1) 整個 App 一起卸載（測試的 `unmount()`、HMR）時，兄弟元件的 ref 已先被設成 null，`null.focus()` 拋 TypeError，而且是在不相干測試的 afterEach 才爆；(2) `react-hooks/exhaustive-deps` 對這種讀法給 warning（ref 值在清理時可能已變）
Fix: 在 effect 一開始就把 `ref.current` 記到區域變數、清理時用區域變數（彈窗開著時背景 inert，選中的分頁不會變，所以開啟當下記下來就是正確目標）；整個畫面卸載時目標已脫離文件，`focus()` 是空操作，不會出錯。單元測試要涵蓋「目標已脫離文件」這條路徑。

## L-019 2026-12-31 tags: qa, return, e2e, popup, regression
Context: #14 Engineer 交付後 e2e 20 項紅，其中 19 項是早先 QA 寫的舊驗收測試（add-meal 10、period-tabs 2、persistence 4、spin 2，行號見 followups Q-36）；Amber 2026-12-31 核准退回 QA
Pitfall: #14 新增「時段不足 3 個自動跳彈窗」，彈窗開啟時 `.app-shell` 為 inert。各 spec 自己定義的本地 `selectTab` 只點分頁、不處理彈窗，切到不足 3 個的時段後下一個 click 報 `element is inert`。共用 `support/hunger-app.ts` 早有 `dismissAnyPopup` 與會關彈窗的 `selectTab`，但本地版沒用。Engineer 暫時關掉彈窗後 35 項中 34 過，證明不是實作錯。新增「會改變全域互動狀態」的功能（彈窗、遮罩、inert）時，QA 時點一寫好的舊測試不會自己知道
Fix: QA 讓各 spec 改用共用 `selectTab`，或本地版後呼叫 `dismissAnyPopup`；日後本地重複定義 helper 前先查 `support/hunger-app.ts`。新增跨畫面的彈窗／遮罩類 Issue 時，Spec 在 Issue 註記「影響哪些既有 spec 的 helper」，QA 時點一就同步處理。`not-enough.spec.ts:852`（AC-9）與 `add-meal.spec.ts:816` 屬 Xvfb 視窗差異（L-010 第 4 類），須 Amber 在 Windows 實跑，不在本次退回範圍的修法內。

## L-020 2026-12-31 tags: qa, return, e2e, reopen, serialize
Context: Engineer #16、#17 實作後驗收測試 7 項紅，Engineer 判斷為測試缺陷；Amber 2026-12-31 核准退回 QA（followups §11 Q-38）
Pitfall: 三類測試缺陷，都還沒碰到 App 就失敗：(a) 重開 App 時沿用 `userDataDir` 又呼叫 `launchWithMeals`，meals 為空所以傳 `meals: undefined`，被 `tests/acceptance/e2e/support/hunger-app.ts:134` 的防呆（契約 §9.2.1，P-06）直接 throw：`edit-meal.spec.ts:842`（AC-6）、`:967`（AC-8）；`delete-meal.spec.ts:493`（AC-2）、`:568`（AC-3）、`:1052`（AC-9），根源是 `delete-meal.spec.ts:76-85` 的 `launchWithMeals`；(b) `page.evaluate` 傳含函式的物件無法序列化：`edit-meal.spec.ts:1150` 的 `{ toString: () => '牛肉麵' }`；(c) `click({ trial: true })` 對停用按鈕會一直等到逾時：`edit-meal.spec.ts:1533-1544` 的 `reachable()` 在 AC-14（`:1449`）初始「沒有可儲存的變更」狀態去測「儲存」。L-010 第 1 類、L-011、L-012 已記過同型問題，仍在新 spec 重犯
Fix: (a) 重開改用 `launchApp({ userDataDir, mainScreen: false })` 自己等分頁（範例：`persistence.spec.ts` 的 `reopenApp`）；(b) `evaluate` 參數只傳可序列化的值，需要特殊物件就在頁面端的函式裡建立；(c) 停用的按鈕不能用 trial click 量「按得到」，要先操作到按鈕可按的狀態再量，或對停用狀態改量可見與位置（修法由 QA 依 AC 文字決定，不放寬斷言）。QA 時點一寫「重開 App」與 `evaluate` 參數時，對照這三條自查；寫完 spec 至少跑一次到「重開」步驟（可在未實作的分支跑，看錯誤訊息是 App 行為而不是 helper throw）。另：視窗寬度 `< 480` 類（`edit-meal.spec.ts:1484`、`delete-meal.spec.ts:946`）屬 Xvfb 限制（L-017、L-019），不在退回範圍，等 Amber 在 Windows 實跑（followups §11 Q-39）。

## L-021 2026-12-31 tags: qa, e2e, helper, windows, flaky
Context: PR #67（純文件）的 Windows CI 偶發紅 `spin.spec.ts:517`，`locator.click: Timeout 30000ms exceeded`、`element is inert`；同一 commit 另一 run 綠（followups §11 Q-40）
Pitfall: 共用 helper `tests/acceptance/e2e/support/hunger-app.ts` 的 `dismissAnyPopup` 把「`waitFor({ state: 'visible', timeout: 300～600ms })` 逾時」當成「沒有彈窗」。慢機上頁面主執行緒忙碌時，連第一次檢查都可能超過短逾時，彈窗明明在 DOM 卻被判成不存在，接著 `selectTab` 點分頁撞 inert 等滿 30 秒。followups 原本推測「彈窗晚出現」，查 `App.tsx` 後不成立：分頁與開啟時的不足彈窗在同一次畫面更新出現。在 WSL 反覆重跑 517（壓力下也是）重現不出紅
Fix: 判斷元素「有沒有」要看當下 DOM（`locator.count()`），逾時只當寬限期，不當結論；點擊前先處理已開啟的阻擋層（`selectTab` 點分頁前先關彈窗）。決定等待訊號前先讀 App 實際的 render／commit 時序，不要只憑現象推測。重現慢機時序問題，用「讓頁面忙碌」（未 await 的 `page.evaluate` 忙迴圈）比反覆重跑偶發失敗有效；穩定性最終仍以 Windows CI 連跑兩次為準。

## L-022 2026-12-31 tags: qa, return, e2e, onboarding, windows, helper
Context: #21 merge main（PR #69 Q-40 helper）後 push `ee0cce6`，Windows CI run 52928724804 紅 2 條；merge 前 `34be12a`（run 52903433631）Windows 綠，本機 Xvfb 這 2 條也綠。Amber 2026-12-31 核准退回 QA
Pitfall: `onboarding.spec.ts:678`「完成後不再自動顯示且可從操作引導重看」與「Esc 結束引導也記為已完成」：略過／Esc 結束引導後重開 App，引導又自動顯示（`expectNoGuide` `:235`，`略過引導` 按鈕 Expected 0、Received 1，每次 retry 都紅）。`34be12a..ee0cce6` 在 src／tests 只動 `tests/acceptance/e2e/support/hunger-app.ts`（Q-40：逾時後若不足彈窗開著就關掉、`selectTab` 點前先關彈窗），onboarding spec 有 import 共用 `launchApp`。共用 helper 的修正只在 Q-40 分支與 main 驗過 Windows，沒有在每個 merge 進去的 feature 分支驗過；本機 Xvfb 綠不代表 Windows 綠。根因待 QA 診斷（helper 與引導互動，或「已完成」旗標在 Windows 寫入時機晚於關閉 App）
Fix: 共用 helper 改動 merge 進 feature 分支後，每個分支都要跑 Windows CI（派 `hunger-windows-ci`）才算完成，不能只看本機 Xvfb。診斷時先在 `34be12a` 與 `ee0cce6` 之間只換 helper 確認是不是 helper 造成；若是 App 寫入時機問題則退 Engineer。不放寬斷言、不加長等待掩蓋。同輪一併處理資安備註：`edit-meal.spec.ts:153`、`delete-meal.spec.ts:148` 本地 `selectTab` 未先關彈窗，`onboarding.spec.ts:288`／`:312` 自帶 `dismissAnyPopup`／`selectTab` 未用共用版（L-019）。

## L-023 2026-12-31 tags: engineer, return, onboarding, race, windows, persistence
Context: L-022 退 QA 診斷後確認根因不在 Q-40 helper，而在 App。Amber 2026-12-31 核准選 A：退回 Engineer 修 App（不採「QA 測試等旗標落地」的作法，避免遮住 App 缺口）
Pitfall: `src/renderer/App.tsx` `finishGuide()` 先 `setGuiding(false)` 關引導，再 `void window.hunger.completeOnboarding()`（不 await）；`src/shared/meal-service.ts` `completeOnboarding` 在餐點庫檔不存在時要先原子寫 `hunger-meals.json`，再原子寫 `hunger-settings.json`。畫面上引導消失 ≠ 旗標已落地；使用者略過／Esc 後立刻關 App，Windows 寫檔較慢時旗標遺失，下次開啟引導又出現。`onboarding.spec.ts:678`（乙段：略過後立刻關）與 `:1012`（Esc）在 Windows CI 紅；本機 Xvfb 寫檔快所以綠。QA 在 build 產物的 `settings.write` 前插 400ms 延遲，本機重現同樣錯誤（Expected 0、Received 1）。`34be12a` 那次綠是時序運氣（推論，該 run 的 log 取不回）
Fix: 「記為已完成」要等持久化完成：renderer 先 await `completeOnboarding` 再結束引導，或 main 在 `before-quit` 前等寫入佇列清空（Engineer 決定，需有單元測試覆蓋）。不改測試斷言、不靠測試端等待掩蓋。凡是「UI 結束即視為已記錄」的持久化動作，都要檢查關 App 時是否會丟寫入；驗證以 Windows CI 為準。

## L-024 2026-12-31 tags: ci, security, return, github-actions, shell, docs-skip
Context: Amber 要求「只改文件的 PR 不跑 Windows CI」（main 已設必要檢查 `test`）。主 agent 在 `chore/ci-skip-docs` 新增 `changes` job 判斷改動範圍，被 `if` 跳過的 `test` 在 GitHub 視為通過。資安 push 前檢查退回（Amber 2026-12-31 核准），兩項 Medium
Pitfall: (1) `! printf '%s\n' "$files" | grep -Evq '^docs/|\.md$'` 搭配 `set -o pipefail`：`grep -q` 讀到第一個非文件行就結束，清單超過 pipe 緩衝（約 64 KB）時 `printf` 收到 SIGPIPE（141），pipefail 讓 pipeline 回 141、`!` 反轉成成功 → 誤判「只改文件」，改程式再塞約 1500 個 .md 墊檔就能讓 CI 假綠。(2) `git diff --name-only` 預設開 rename 偵測，只列新路徑；把 `*.spec.ts` 改名成 `.md` 或把 `src/` 檔移進 `docs/` 就被判成只改文件（等於刪測試卻顯示綠燈）。另：push 與 pull_request 兩個 run 比較基準不同（before..sha vs base...head），同一 SHA 可能一個跳過一個照跑
Fix: 判斷「全部符合」時不用會提早結束的 pipe：先 `nondoc="$(grep -Ev ... <<<"$files" || true)"` 再判斷是否為空；`git diff` 加 `--no-renames`；push 到非 main 分支改用 `origin/main...sha` 與 PR 一致；`hunger-windows-ci` 遇 `test` skipped 回報「未判定」不算通過。凡「跳過＝通過」的 CI 閘門，判斷式要 fail-safe（任何異常都照跑），並用大量檔名、改名、空 diff、缺基準等情境實測

## L-025 2027-01-01 tags: ci, windows, flaky, artifact, diagnosis
Context: #21 `5669b51` Windows CI run 53080860308 attempt 1 偶發紅 `not-enough.spec.ts:1038`（`:1027` 新增後「新增餐點」dialog 5 秒未關），attempt 2 全綠。之後派 Engineer 診斷（followups Q-43），Amber 2027-01-01 核准記入
Pitfall: 在 GitHub Actions 按「Re-run」重跑同一個 run 後，前一次 attempt 上傳的 artifact 不見了（`test-artifacts` id 18378166824 用 `gh api .../artifacts/<id>` 回 404，run 的 artifacts 清單為空）。trace.zip、失敗截圖、`error-context.md` 全部拿不到，只剩 job log，只能確定「dialog 5 秒仍在」，無法判斷 main 回了什麼，根因因此無法判定
Fix: Windows CI 紅了，**重跑前先取證**：`gh run download <run-id> -n test-artifacts -D <$TMPDIR 下新的空目錄>`，並記下 run／attempt／artifact id，再重跑。偶發紅也一樣，取證不花成本，重跑後就沒了。`hunger-windows-ci` 回報失敗時要先下載 artifact 才建議重跑。下載的 artifact 是測試產物，不 commit；摘錄進文件前先確認沒有本機路徑或環境資訊

## L-026 2027-01-01 tags: qa, return, e2e, reopen, locator, regression
Context: Engineer #15（`222a896`）、#18（`4cc5f00`）實作後，驗收測試共 5 項紅，Engineer 判斷為測試缺陷；Amber 2027-01-01 核准退回 QA（followups Q-44）
Pitfall: 三類測試缺陷，都不是 App 行為：(a) 重開 App 傳 `meals: undefined` 撞 `support/hunger-app.ts:134` 防呆（L-020(a) 同型，再次重犯）：`add-duplicate.spec.ts:903`、`:1225`、`:1505`，根源是同檔 `:99-101` 的 `launchWithMeals`；(b) 定位器綁死對話框標題，功能改變標題後找不到元素：`add-meal.spec.ts:708`（AC-17）的 `dialogOf`（`:46-47`，`name: '新增餐點'`），#18 撞名時標題變「修改既有餐點」，`:724`／`:734`／`:736`／`:744-745`／`:766-770` 全部落空；(c) 舊 spec 讀列文字的 helper 不知道後來的 Issue 會在列內加標籤：`delete-meal.spec.ts:748`（`:694`「轉動中無法刪除」）的 `rowNames`（`:313-315`，只去掉時段名），#15 依契約 §7.3 在結果列加「本次結果」後多出文字。(c) 在 main 上是綠的，要到 #15 合併才會紅——QA 分支落後 main 越多（本輪 159／234 commit），越容易出現這種「各自綠、合起來紅」
Fix: (a) 重開一律用 `reopenApp` 寫法（`launchApp({ userDataDir, mainScreen: false })` 加等待就緒，範例 `persistence.spec.ts:59`）；(b) 對話框定位器依 AC 描述的狀態選對應名稱（撞名後用 `modifyDialog`），不要全檔共用一個綁標題的 helper；(c) 讀列內名稱改讀名稱元素（如 `.meal-name`）或明確排除已知標籤，不讀整列 textContent。Spec 開 Issue 時，若會在既有元件加文字／改標題，在 Issue 註明「可能影響哪些既有 spec 的 helper」；QA 時點一寫完 spec 後，至少 merge 一次 main 跑到「重開」與讀列文字的步驟。不放寬斷言。視窗寬度 `< 480` 類紅項屬 Q-39，不在退回範圍

## L-027 2027-01-01 tags: main-agent, dispatch, backup, engineer, docs
Context: 主 agent 派 Engineer 在 `docs/followups-q45` 寫 followups Q-45，派工指示寫「先 `cp <檔> <檔>.bak-$(date +%Y%m%d)` 備份，.bak 不得 commit，寫完後刪掉」
Pitfall: Engineer 用 `rm docs/specs/2026-12-25-contract-batch-followups.md.bak-*` 清備份，萬用字元連同先前留下的歷史備份（`.bak-20261225-3` 等）一起刪掉。`*.bak-*` 被 `.gitignore:26` 忽略、從沒進 git，無法還原；只有 commit 過的版本能從 `git log -- <檔>` 找回，未 commit 的中間草稿永久消失。根因是派工指示只說「刪掉」，沒限定「只刪本次建立的那一個」，而同名前綴的舊備份早就存在
Fix: 派工要求備份時，給一個本次專用、不會與舊檔撞名的確切檔名（例如 `<檔>.bak-<日期>-<任務代號>`），並寫明「只刪這個確切檔名，禁止用萬用字元刪 .bak」；或直接讓備份留著（已被 ignore，不會進 commit）。清理前先 `ls <檔>.bak-*` 看有哪些，只動自己建的

---
## Archived (entries that have been folded into another file, or retired, move here)
(none yet)
