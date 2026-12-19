# 考務小幫手

純前端網頁 App（GitHub Pages）。學生資料只存在使用者本機，本 repo 公開，**不得出現任何真實學生姓名、學號、帳號**。需求與決定見 `docs/requirements.md`、`docs/decisions.md`；所有文件的入口是 `docs/README.md`（文件地圖），待辦只看 `docs/todo.md`。`docs/archive/` 是歷史紀錄，不當現行指示。

## 設計規範

任何新增或修改畫面、版面、元件、樣式，先讀 `docs/design/DESIGN.md`，並使用 `docs/design/tokens.css` 的變數，不要在元件內寫死色碼。成品頁與原型在 `docs/design/mockups/`，只用假資料。改了規範要在同一個 PR 內更新 DESIGN.md 與成品頁。改稿必升版號並更新 `docs/design/稿版號.md`、重發成品。座位稱呼：左右＝橫排（標「第N排」）、前後＝深位（標數字），座標寫「排－深位」。

設計員（或任何接手設計稿的人）開工先讀 `docs/design/設計員交接-最新.md` 與 `docs/design/稿版號.md`：以使用者審核通過的最新稿為實作基準（版號與通過日期以 `稿版號.md`〈基準規則〉為準，不在此寫死），實作中要改稿必須回頭改稿、升版號並在 commit 註明原因，不可默默變更。

## UI 一律用設計系統與共用元件（強制，使用者 2026-11-18 定）

使用者原話：「所有跟 UI 與匯出檔案樣式相關的問題，都要由設計員來修改，不要亂改」；「有設計系統還可以不強制用他！」。
- 設計系統＝`docs/design/DESIGN.md`、`docs/design/tokens.css`、`docs/design/mockups/設計系統.html`，程式裡的共用元件在 `src/ui/components/`（`Button`、`Alert`、`Modal`、`ConfirmModal`、`ConfirmButton`、`EmptyState`、`Switch`、`Stepper`、`PageHead`、`RoomList`、`SeatChart` 等）。
- 任何畫面都要先找現有元件與樣式來用；同一件事（刪除確認、重置、空白狀態、開關、提示條、返回按鈕、教室清單與座位編輯）全站只能有一種畫法。**不得另外自己寫一套**（含 `window.confirm`、裸 checkbox 當開關、自寫小灰字空白狀態、自訂 modal）。
- 現有元件不夠用，先回報調度員由設計員擴充設計系統，再實作；不得在頁面內繞過。
- UI 與匯出檔樣式（邊距、字級、版面）一律由設計員定案；施工與修復對話不得自行決定樣式數值。
- 調度員審 PR 時檢查這一條，自己另寫樣式的 PR 一律退回。已知違規盤點見 Issue #413 與 `docs/design/UI統一盤點.md`（設計員分支）。

## 程式版號

每次有使用者看得到的變更併進 `main` 之前，必須先依語意化版本升 `package.json`、`package-lock.json` 與 `public/version.json`（含 `releaseDate`，對外卡片讀這個檔；`src/versionJson.test.ts` 會檢查與 package.json 一致）的 `version`（版號顯示在頁尾，由建置帶入）：新增功能（向下相容）升次版號，只修 bug 升修訂號，不相容的變更升主版號。併 PR 的人（調度員或直接施工的對話）負責檢查，只有純文件變更可不升。升版號與其內容同一個 PR，或緊接著的獨立 PR；回報要寫新版號。

## 考生與自習生規則（必讀）

排座、容量、對帳、輸出的任何工作，開工先讀 `docs/decisions.md` 的 **D135**（考生與自習生規則）。重點：只有學測與分科有自習；每個學生每個時段都要有座位，自習生也當考生排座位（不印標籤）；考生多數則自習生抽離、反之亦然，同一間教室不可同時有人考試與自習；對帳以學生名冊為準，**要算教室夠不夠，不只座位**。使用者已多次對不同對話重複說明，不要再問已寫在這裡的事。未修正的落差見 Issue #400。

## 設計稿與 PR 的規則對照關卡（強制，使用者 2026-11-19 因設計稿又把考生與自習生畫在同一間教室而定）

使用者原話：「我已經說過考生跟自習生不在同一教室，結果設計員的稿又把它畫在同一間教室」「這樣不斷地做錯，然後又要再檢查哪裡做錯，一直浪費額度」。原因：稿拿舊稿修補，沒重讀較新的決定（D135⑧ 早已寫明舊的混排被取代）。
- **開工前**：凡是改稿、改畫面、改排座／自習／教室／對帳／匯出的工作，先讀 `docs/decisions.md` 裡**日期比該稿或該程式更新**的所有決定（至少 D135、D137、D141～），不憑印象、不只讀派工單。舊稿與舊決定衝突時，**以較新的決定為準**，不是照舊稿補丁。
- **交 PR 前**：PR 描述必須有一段「規則對照」：列出本次相關的決定編號，逐條寫「符合／不涉及」。涉及教室用途的，一定要寫明：考生與自習生不在同一間教室（D135⑥）、自習生也進排座引擎排位置且不印標籤（D135③⑤）。
- **自己 grep**：稿與 DESIGN.md 不得再出現「混排」「同一張原班座位表」「考試中保留座位」這類被取代的說法（歷史說明除外）。
- **調度員審查**：審稿與審 PR 不只看改了哪些檔，要對照上述決定逐項核對；沒有「規則對照」段落的 PR 一律退回。派工單必須列出該包「現行有效的規則清單」。

## 去識別化（使用者 2026-11-19 硬規則）

- 任何檔案、程式碼、測試資料、文件、commit 訊息、PR 說明，一律不得出現作者的真實中文姓名或所屬學校名稱；署名只用公開代號 derliang，學校一律寫「○○中學」。Claude 代為 commit 時，作者名依使用者全域規則用 `Claude-<裝置簡稱>`（桌機 `Claude-desktop <noreply@anthropic.com>`，以一次性 `git -c user.name=… -c user.email=…` 指定），不冒用使用者名字。寫入前自查，違者退回。

## Issue 與待辦狀態同步（使用者 2026-11-22 因「todo 重複、Issue 沒人認領、做完了不知道」裁示採用）

- **狀態表為準**：`docs/todo.md` 頂端「Issue 狀態表」是 Issue 現況的唯一來源；每張開啟的 Issue 一列，狀態詞固定四種（待驗收／已修未複測／未完成／待裁示），「認領」欄必填（對話名稱或「無人」）。
- **修 Issue 的 PR 同一個 PR 更新該列**，並在 Issue 留言現況（版號、決定編號）；調度員審 PR 時檢查，沒更新的退回。
- **Issue 內文只代表開單當下**，現況以最新留言與狀態表為準；內文不寫狀態字。
- **版號與決定編號以併入後的 `public/version.json`、`docs/decisions.md` 為準**，不抄 PR 標題的暫取值。
- **舊段落不疊在 todo**：完成的舊內容搬到 `docs/archive/` 並在 `docs/archive/INDEX.md` 登記；調度員每次併 PR 後核對「狀態表內的 Issue ＝ `gh issue list --state open` 的 Issue」。

## 本機 CI（範圍化 pre-push）

- `.githooks/pre-push` 只轉呼叫 `.ci/ci-runner.py`，設定在 `.ci/scopes.json`。舊 hook 的三道檢查都保留：`npm run typecheck`、`npm run lint`（只擋 error）、`npm test`。依這次 push 的變更檔決定範圍：只改文件、圖示、`scripts/` 不跑檢查；改 `docs/design/tokens.css`、`src/styles/app.css`、`public/version.json`、`index.html` 等測試會讀的檔案，只跑讀它們的測試；改單一 `src` 模組，跑 typecheck、lint，加「匯入到它」的測試；改共用檔（`package.json`、`tsconfig*.json`、`vite.config.ts`、`eslint.config.js`、字型檔）或對應不到的檔案，跑全套（約 90 秒）。同內容測過全綠會命中快取，同一 repo 同時只跑一組（機器鎖）。
- 不提供跳過旗標；不要用 `--no-verify`。強制全套：`PRE_PUSH_FULL=1`。看會跑什麼：`PRE_PUSH_DRYRUN=1 PRE_PUSH_FILES=檔名 python .ci/ci-runner.py plan`。
- **合併前關卡（整合者併 PR 前必跑）**：`python .ci/ci-runner.py gate`（typecheck、lint、`npm test`、`npm run build`）。範圍化全綠不等於全套全綠。新增測試或讓測試讀取新檔案時，同步檢查 `.ci/scopes.json` 的 `tiers`。
- 規則與工具來源：claude-skills 的 `共同記憶/WORKFLOW.md`〈本機 CI：範圍化測試〉。
