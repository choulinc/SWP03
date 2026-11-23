# 06: 部署到 Firebase Hosting 並上線驗證

**What to build:** 建立 Firebase 專案與 Web App，啟用 Google 登入與 Firestore，部署安全規則與網站，從正式網址完成一輪登入、新增、勾選、修改、刪除、登出。

**Blocked by:** 04, 05

**Status:** done

- [x] 正式網址可開啟，重新整理任一路徑都回到 App（`/` 與深層路徑皆 HTTP 200）
- [x] Google 登入已啟用；Auth API 對正式網域回傳 Google 授權網址，`/__/auth/handler` 為 200
- [ ] 正式環境完成一輪 CRUD 操作（需真人 Google 帳號，待使用者在正式網址試用；同一流程已在模擬器通過）
- [x] 安全規則已部署：未登入讀取與寫入其他路徑都回傳 PERMISSION_DENIED
