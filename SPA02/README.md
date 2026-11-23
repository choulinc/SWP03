# SPA02 作業清單

[正式網址](https://aiad-homework-list.web.app)：React + Firebase 的單頁應用。用 Google 登入後管理自己的作業，依截止日排序、逾期標紅，手機與電腦即時同步，只有本人看得到。

依 [SPA01 規格](../SPA01/SPEC.md) 以 mattpocock/skills 流程完成：`to-tickets` 拆成 6 張垂直切片（[`.scratch/homework-list/issues/`](.scratch/homework-list/issues/)），再以 `implement` + `tdd` 逐張實作。使用的 skills 收在 [`.claude/skills/`](.claude/skills/)（MIT 授權）。

## 功能

- Google 登入、登出；重新整理後保持登入；手機擋彈出視窗時改用重新導向。
- 新增作業：名稱必填（≤100 字）、課程與截止日選填（課程 ≤50 字）。
- 未完成依截止日排序，無截止日排最後；逾期顯示紅色「已逾期」，今天截止顯示「今天」。
- 勾選完成後移到「已完成」區塊；可取消勾選、修改、刪除（刪除前在列內確認）。
- 以 `onSnapshot` 即時同步，錯誤時顯示中文訊息。

## 資料與安全規則

作業存在 `users/{uid}/assignments/{id}`，欄位為 `title`、`course`、`dueDate`（`YYYY-MM-DD` 或 null）、`done`、`createdAt`、`updatedAt`。[`firestore.rules`](firestore.rules) 只允許本人讀寫，並檢查欄位種類、型別、長度、日期格式與伺服器時間；其他路徑一律拒絕。

## 測試

| 指令 | 內容 | 結果（2026-11-23） |
| --- | --- | --- |
| `npm test` | 核心邏輯：驗證、截止狀態、排序分組 | 15 通過 |
| `npm run test:rules` | 安全規則，於 Firestore 模擬器執行 | 25 通過；把規則改成全開放時對應測試會失敗，證明測試有效 |
| `npm run typecheck`、`npm run lint` | TypeScript、oxlint | 無錯誤 |

另以 `npm run emulators` + `npm run dev:emulators` 在本機模擬器用瀏覽器完整操作：登入、空白與超長驗證、新增四筆（逾期、今天、未來、無截止日）排序正確、勾選完成、修改帶入原值、刪除確認、重新整理保留、390px 手機版面無水平捲動、登出。

## Code Review

依 `implement` 最後一步做了兩面向的 `code-review`（程式品質、規格符合度），發現的問題已先寫測試再修正並重新部署，見 [CODE_REVIEW.md](CODE_REVIEW.md)。

## 上線驗證（2026-11-23）

- 正式網址首頁與任意深層路徑皆 HTTP 200（SPA 重寫生效）。
- Google 登入已在 Firebase Console 啟用，Auth API 對正式網域可產生 Google 授權網址。
- 正式 Firestore 規則生效：未登入讀取作業、寫入其他路徑都回傳 `PERMISSION_DENIED`。
- 以真人 Google 帳號在正式網址操作需要本人登入，未由 AI 代為執行；相同流程已在模擬器完整通過。

## 開發與部署

```bash
npm install
cp .env.example .env.local   # 填入 Firebase Web 設定
npm run dev
npm run build && npx firebase deploy --only firestore:rules,hosting
```

Firebase 專案 `aiad-homework-list`：Firestore 位於 `asia-east1`，Hosting 已設定所有路徑重寫到 `index.html`。`firebase@12.19.0` 內部的 `@firebase/app` 版本不一致，`package.json` 以 `overrides` 統一為 0.16.7，否則規則測試會因載入兩份 `@firebase/app` 而失敗。
