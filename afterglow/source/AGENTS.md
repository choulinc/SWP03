## 規則
- 一律使用繁體中文進行對話與撰寫註解。
- 修改程式碼前，先簡要說明修改計畫。
- 環境變數及 API Keys 必須放 .env.local，嚴禁硬編碼在程式碼裡

## 技術棧
- 前端：React + Vite + TypeScript + Tailwind
- 驗證與資料庫：Firebase Auth + Cloud Firestore
- 部署：GitHub Pages（示範模式）／Firebase Hosting

## 專案慣例
- 顏色一律來自 src/lib/sky.ts 的天空配色，透過 CSS 變數（--ground、--ink、--accent…）使用，不寫死色碼
- 動效元件放在 src/components（來自 React Bits、Aceternity UI、Motion Primitives、Cult UI、Animate UI），可以直接修改
- 改動 src/lib 的計算邏輯時，同步更新 tests/ 並執行 npm test
