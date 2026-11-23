# SPA02 Code Review

依 mattpocock/skills 的 `code-review`（`implement` 的最後一步）進行。比較基準 `45fff06...42e9fe6`，範圍 `SPA02/`。兩個面向由兩個獨立的子代理平行審查，結果分開列出。

規格來源：[SPA01/SPEC.md](../SPA01/SPEC.md)、[grill-me.md](../SPA01/grill-me.md)、[tickets](.scratch/homework-list/issues/)。程式規範來源：專案沒有 CODING_STANDARDS 等文件，只有 `.oxlintrc.json`（工具強制，已通過），因此以 Fowler 程式碼壞味道清單審查。

## Standards

- 沒有違反文件化規範的地方。
- 壞味道（判斷題）：型別 `AssignmentForm` 與同名元件衝突；`run()` 名稱看不出會清錯誤並重新拋出；`maxLength={TITLE_MAX + 20}` 的 `+20` 沒有說明；錯誤碼讀取 `(error as { code?: string }).code` 重複兩處；長度上限同時寫在規則與程式；日期字串是 Primitive Obsession（目前規模可接受）；`signOutUser` 是輕微 Middle Man；`main.tsx` 沒有分號，與其他檔案不一致。
- 可能的正確性問題：前端與規則計算長度方式不同；頁面跨過午夜「今天」不更新；離線時儲存按鈕卡在「儲存中…」；沒有呼叫 `getRedirectResult`，重新導向登入失敗時沒有訊息；`errorMessage` 遇到非物件錯誤會崩潰。

## Spec

- 缺漏或不完整：清單第一次載入失敗時仍顯示「載入中…」；登出失敗與重新導向登入失敗沒有中文訊息（使用者故事 28）；規則接受前後有空白的名稱與課程；前端與規則的字數算法未經測試驗證。
- 規格未要求但加入（皆無害，保留）：「已逾期」文字標籤、「全部完成了」提示、已完成數量、`select_account`、未設定 Firebase 時的提示、模擬器開發模式、編輯時捲到頂端。
- 實作有疑慮：規則的日期格式接受 `2026-13-99`；跨過午夜「今天」標示過時。
- 確認正確：使用者故事 5、10–14、16、17、19、20、22–24、26、29；ticket 04；伺服器時間與 `createdAt` 不可改；兩個測試接縫都有涵蓋。

## 修正（2026-11-23）

先寫失敗測試再修正：

| 問題 | 修正 | 測試 |
| --- | --- | --- |
| 字數算法不一致 | 實測規則 `size()` 以 UTF-16 單位計算（中文 1、emoji 2），前端改用 `String.length` 一致計算，兩處上限互相註明 | 規則：100 中文可、101 中文拒、50 emoji 可、51 emoji 拒、課程 51 字拒；單元：51 emoji 拒 |
| 規則接受前後空白 | 規則要求 `title == title.trim()`、`course == course.trim()` | 規則：未修剪的名稱與課程被拒 |
| 規則接受不存在的日期 | 月份限 01–12、日期限 01–31 | 規則：`2026-13-01`、`2026-12-32` 被拒 |
| 首次載入失敗卡在「載入中」 | 顯示「清單載入失敗」與重新載入按鈕 | 手動 |
| 重新導向登入、登出失敗無訊息 | 登入頁呼叫 `getRedirectResult` 顯示錯誤；登出失敗顯示訊息 | 手動 |
| 跨過午夜「今天」不更新 | `useToday` 每分鐘及切回分頁時更新 | 手動 |
| 離線儲存卡住 | 寫入不等待伺服器確認（Firestore 先寫本機快取並即時更新畫面），失敗時顯示錯誤 | 模擬器：送出後表單立即清空 |
| 命名與重複 | `AssignmentFormValues`、`writeReportingErrors`、共用 `errorCode()`（可處理 null）、移除 `+20`、`main.tsx` 補分號 | typecheck、lint |

未處理：日期字串改為專屬型別（目前規模不需要）、`signOutUser` 保留以集中管理 `auth`。

修正後：單元測試 15 通過、規則測試 25 通過、typecheck 與 lint 無錯誤；模擬器重跑完整流程（含 51 emoji 被擋、前後空白自動修剪後成功儲存、送出後表單立即清空、勾選、修改、刪除確認、登出）。已重新部署 Hosting 與 Firestore 規則。
