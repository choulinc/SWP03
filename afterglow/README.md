# 餘暉｜西子灣夕照預報

**網站：<https://choulinc.github.io/SWP03/afterglow/>**

今天傍晚要不要走去西子灣？這個 SPA 拿 Open-Meteo 的雲層預報算出「火燒雲指數」，用你瀏覽器的時間即時算出太陽位置，畫出此刻的西子灣天空；決定要去的人可以打卡，看完再記一筆夕陽日誌，順便幫預報打分數。

## 功能

| 畫面 | 做什麼 |
| --- | --- |
| 今晚 | 依真實太陽高度角畫出的天空、海面與柴山、旗後燈塔剪影；整個網站的配色跟著天空變。拖曳下方的太陽，可以預覽傍晚每一分鐘的天色 |
| 為什麼是這個分數 | 高雲、中雲、低雲的雲量剖面，標出「理想範圍」與「會擋光」，用白話說明分數怎麼來 |
| 接下來幾天 | 每天的火燒雲指數長條圖，點一天就把上方天空換成那天 |
| 誰會去 | 即時打卡（Firestore `onSnapshot`）。打卡到「西子灣海堤」的人，會變成坐在海堤上的人影 |
| 夕陽日誌 | 新增、編輯、刪除（可復原）觀測紀錄；自動帶入當天預報分數，統計「預報猜中幾次」 |
| 動態島 | 頂部倒數：日落、火燒雲時段、藍調時刻；點開看今天傍晚的時刻表 |

## 技術

- React + Vite + TypeScript + Tailwind CSS v4
- Firebase Auth（Google 登入）＋ Cloud Firestore；**沒有設定 Firebase 時自動進入示範模式**，資料存在瀏覽器
- 雲層資料：[Open-Meteo](https://open-meteo.com/)（免金鑰）。連不上時依序改用上次的快取、內建快照
- 太陽位置：改寫自 SunCalc 的公式，全部在前端計算
- 測試：Vitest（`source/tests/`，15 個測試：日落時刻、分數、預報解析、猜中判斷）

### 動效元件從哪來

| 來源 | 元件 | 用在哪裡 |
| --- | --- | --- |
| React Bits | BlurText | 標題逐字浮現 |
| React Bits | ClickSpark | 按「我會去」時噴出太陽色火花 |
| Aceternity UI | Floating Dock | 底部導覽（改寫：手機版改成永遠展開、標示目前位置） |
| Motion Primitives | Sliding Number | 動態島的倒數數字 |
| Motion Primitives | Text Effect | 換日期時，原因說明逐字淡入 |
| Motion Primitives | Tilt | 日誌明信片的傾斜 |
| Cult UI | Dynamic Island | 頂部的日落倒數 |
| Cult UI | Expandable Screen | 「記一筆夕陽」從按鈕展開成全螢幕表單 |
| Animate UI | Stars Background | 太陽低於 -5° 後浮現的星空 |
| Animate UI | Tabs（highlight） | 七日長條圖與日誌篩選的滑動選取框 |
| libraries.dev | border-beam | 指數 55 分以上時，打卡按鈕邊框的流光 |

元件都用 shadcn CLI 從各自的 registry 加進 `source/src/components/`，是可以直接改的原始碼。

### 設計原則（參考 [impeccable](https://github.com/pbakaus/impeccable)）

- 第一眼就是「機制本身」：天空不是背景圖，而是依太陽高度角即時畫出來的
- 顏色從主題來：整站配色由 `source/src/lib/sky.ts` 依太陽高度決定，白天、黃昏、夜晚各不相同
- 一個主要動畫時刻（拖曳太陽改變整個網站的顏色），不在每個區塊都加淡入
- 不用漸層文字、側邊色條、emoji 圖示；文字對比依天色加上遮罩
- 尊重 `prefers-reduced-motion`：關掉雲的飄動、倒影閃爍與卡片傾斜

## 火燒雲指數怎麼算

取日落前後兩個整點的雲量內插：

1. 中、高雲合計覆蓋率在 50% 左右最好（能被夕陽染紅的「畫布」），太少或太厚都扣分
2. 低雲超過 10% 開始扣分，70% 以上幾乎看不到太陽
3. 能見度低於 20 公里、濕度高於 85%、降雨機率，都會再打折

這是實驗性估算，不是氣象局的官方預報。日誌裡的「預報猜中」統計就是用來驗證它。

## 本機開發

原始碼在 [`source/`](source/)，以下指令都在 `afterglow/source` 裡執行。

```bash
npm install
npm run dev
```

```bash
npm test
```

### 接上 Firebase

1. 在 Firebase Console 建立專案，啟用 Authentication 的 Google 登入與 Cloud Firestore
2. 複製 `source/.env.example` 成 `source/.env.local`，填入專案設定
3. 部署安全規則：`firebase deploy --only firestore:rules`

Firestore 結構：

- `users/{uid}/entries/{id}`：日誌，只有本人能讀寫
- `checkins/{日期}_{uid}`：打卡，每人每天一筆，登入的人都看得到

### 部署

- GitHub Pages：在 `afterglow/source` 執行 `npm run build:pages`，會把網站輸出到上一層的 `afterglow/`，push 後由 repo 既有的 Pages workflow 發佈
- Firebase Hosting：`npm run build && firebase deploy --only hosting`

## 已知限制

- GitHub Pages 版本沒有放 Firebase 設定，所以是示範模式；「誰會去」的名單是標了「示範」的範例資料
- 火燒雲指數只看雲量，沒有考慮空氣污染物與雲的實際位置（是否在西方）
- 海堤人影最多畫 16 個

規格與驗收條件：[SPEC.md](source/SPEC.md)
