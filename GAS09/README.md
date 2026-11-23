# GAS09 發票自動 OCR APP

[GAS09 線上網站](https://script.google.com/macros/s/AKfycbzhg0k0yMenaOUZzVOeFE52rXUxMZzz0GRuR-IYSKQMkPXPWLfGGHEPiCnyVbE9rvAb/exec?app=09) 已部署（共用 Web App 版本 10，2026-11-17）。

依[老師的任務說明影片](https://drive.google.com/file/d/1dvsbYETg_Q9mjV46yoRtzBYQkfnBXDAd/view)實作：用手機拍照或選照片，交給 Gemini 辨識發票或收據，結果寫入 Google 試算表，再依月份查看發票清單與消費總額。

## 功能

- **📸 拍照記帳**：「拍照」直接開啟手機後鏡頭，「選照片」從相簿選擇。照片先在瀏覽器縮到長邊 1600px 的 JPEG 再上傳，畫面顯示預覽與「Gemini 辨識中...」。
- **辨識結果**：顯示發票號碼、開立日期、商店名稱、統一編號、總金額與明細，並寫入試算表。
- **📅 發票清單**：月份選單由試算表內的開立日期產生，顯示該月發票張數、消費總額與各張發票卡片。

## 試算表欄位

`發票辨識APP` 試算表的 `發票紀錄` 工作表：

| 辨識時間 | 發票號碼 | 開立日期 | 賣方名稱 | 賣方統編 | 總金額 | 明細摘要 |
| --- | --- | --- | --- | --- | --- | --- |

發票號碼、日期與統編以 `'` 開頭寫入，存成文字，統編的前導 0 不會被吃掉（影片中 `01434553` 變成 `1434553`）。實測發現 `appendRow` 會無視欄位的純文字格式，所以改用 `setValues`。

## 辨識規則

Gemini 以 `responseSchema` 回傳固定 JSON，伺服器再逐欄驗證後才寫入：

- 民國年換算西元，日期必須是有效的 `yyyy-MM-dd`。
- 發票號碼須為兩碼英文加八碼數字，統編須為八碼數字，否則記為「無」。
- 總金額須為非負整數。模型另回傳各品項「總價」加總，與總計不一致時以品項加總為準；手寫大寫金額中被劃掉的「萬」「千」容易誤讀。
- 看不出日期或金額、或照片不是發票時，顯示錯誤且不寫入。
- 文字欄位去除換行，並移除開頭的 `=`、`+`、`-`、`@`，避免被試算表當成公式。

## 設定

指令碼屬性：

- `GEMINI_API_KEY`：Google AI Studio 金鑰。
- `GEMINI_OCR_MODEL`：選填，預設 `gemini-3.5-flash`（與影片相同）。回 503 或 429 時自動改用 `gemini-3.5-flash-lite` 再試一次。
- `GAS09_SPREADSHEET_ID`：由 `setupSpreadsheet` 自動建立與寫入，不需手動填寫。

## 安裝

1. 將 `Code.gs`、`Gemini.gs`、`index.html`、`Stylesheet.html`、`JavaScript.html` 與 `appsscript.json` 放入 Apps Script 專案。
2. 在編輯器執行一次 `setupSpreadsheet`，授權後記錄輸出的試算表網址。
3. 部署為網頁應用程式：執行身分選「我」，存取權選「所有人」。

也可使用 `GAS-deploy/` 的共用部署版，以 `?app=09` 開啟；共用版中初始化函式名稱為 `gas09_setupSpreadsheet`。

## 實測

2026-11-17 以影片中的手寫收據（[`test-receipt.jpg`](test-receipt.jpg)）實測：

1. 第一次：`gemini-3.5-flash` 回 5xx，畫面顯示「Gemini 服務暫時無法使用」，因此加入 Flash-Lite 備援。
2. 第二次：辨識並寫入成功，日期 2011-06-07（民國 100 年）正確，但總金額讀成 1,750（應為 750），統編寫入試算表後前導 0 消失。因此加入品項加總核對與文字寫入。
3. 版本 10 重測：開立日期 2011-06-07、統編 01434553（清單與試算表都保留前導 0）、總金額 750、明細「水果一批 10」皆正確；商店名稱讀成「阿溝水果專賣店」（正確為「鴻」，印章模糊）。第二次的錯誤紀錄已從試算表刪除，目前只保留正確的一筆。
