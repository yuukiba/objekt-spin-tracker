# Objekt Spin Tracker

[English](README.md) | **繁體中文**

> **介面語言：** 本應用程式介面以**繁體中文（zh-TW）**為主。文件提供英文（[English](README.md)）與繁體中文（本文件）兩種版本。

專為 Cosmo 的 **Objekt Spin** 記錄追蹤而設計的自架式漸進式網頁應用程式（PWA），支援 Windows、iPad 與 iPhone，並可安裝為 PWA。  
目前版本：**v3.8.2**。

## 功能特色

- **多帳戶管理**：管理多個帳戶的 Email、帳戶 ID、數字代號、Objekt 數量與登入裝置；可停用／啟用帳戶而不刪除歷史記錄。
- **Spin 記錄**：記錄 FCO、碎、PCO 結果，支援 PCO 出現標記、PCO 位置（1–16）與可手動修改的時間戳。
- **次數與計時器**：可用次數（0–3）管理、可設定倒數計時、到期自動恢復次數，並可手動修改可用次數。
- **統計看板**：全域與單帳戶總計、每日／月度統計、分頁歷史記錄、失敗率／PCO 出現率、PCO 命中機率（含 95% Wilson 信賴區間）與內建參考機率。
- **進階分析面板**：滾動勝率圖表、每日波動圖表、帳戶績效排名、4×4 貝氏 PCO 位置熱圖，以及以 SPRT 偵測 PCO 爆發。
- **高效率操作**：列表與卡片雙檢視、多欄排序、即時搜尋、帳戶詳情彈窗，以及鍵盤快速鍵（F/S/P 記錄搭配 Y/N 確認）。
- **側邊欄工具**：分頁 PCO 位置日誌與行內位置編輯、1–16 隨機選號工具。
- **資料管理**：JSON 備份匯出／匯入還原、CSV 匯出，以及增量雲端同步。
- **PWA 體驗**：可安裝於 Windows、iPad、iPhone；Service Worker 靜態資源快取；深色／淺色主題；響應式繁體中文介面。

## 架構

```
+----------------------------------------------------+
| Cloudflare Pages (Static Hosting)                  |
| public/index.html + manifest.json + sw.js           |
|         | fetch('/api/...')                         |
|  Windows Chrome ---+                                |
|  iPad Safari  -----+----> HTTPS                     |
|  iPhone Safari ---+                                 |
+---------------------------+------------------------+
                            |
+---------------------------v------------------------+
| Pages Functions (API Layer)                        |
| functions/api/[[path]].js                          |
|  +-- GET    /api/data         -> Full data read    |
|  +-- POST   /api/data         -> Full sync (import)  |
|  +-- POST   /api/accounts     -> Create account    |
|  +-- PUT    /api/accounts/:id -> Update account    |
|  +-- DELETE /api/accounts/:id -> Delete account    |
|  +-- POST   /api/records      -> Create record     |
|  +-- PUT    /api/records/:id  -> Update record     |
|  +-- DELETE /api/records/:id  -> Delete record     |
+---------------------------+------------------------+
                            | D1 binding
+---------------------------v------------------------+
| D1 Database (serverless SQLite)                    |
|  +-- accounts (with disabled column)               |
|  +-- records                                       |
+----------------------------------------------------+
```

- **前端**：部署於 Cloudflare Pages 的 PWA（免費方案、全球 CDN）
- **API 層**：Cloudflare Pages Functions，採**增量 CRUD**（單列新增／更新／刪除）；全量 POST 端點保留供備份匯入相容使用
- **資料庫**：Cloudflare D1（伺服器端 SQLite；免費方案足以個人使用），含 `accounts` 與 `records` 資料表
- **跨裝置同步**：所有裝置存取同一網域，透過 API 共用同一份資料

## 環境需求

- [Node.js](https://nodejs.org/) 18+
- [Cloudflare 帳號](https://dash.cloudflare.com/sign-up)（免費）
- 具 **Workers Scripts**、**Cloudflare Pages**、**D1: Edit** 權限的 Cloudflare API Token（或使用 `npx wrangler login` 互動登入）
- 網域為選填（預設提供 `*.pages.dev` 子網域）

## 快速開始

```bash
# 1. 安裝依賴
npm install

# 2. 建立／設定 D1 資料庫
npx wrangler d1 create objekt-spin-tracker-db
# 複製輸出的 database_id

# 3. 複製並編輯設定範本
cp wrangler.toml.example wrangler.toml
# 貼上 database_id，並將 "name" 改為你自己的唯一 Pages 專案名稱

# 4. 套用資料庫 schema（正式 D1 必須加 --remote）
npx wrangler d1 migrations apply objekt-spin-tracker-db --remote

# 5. 建立 Pages 專案（將 YOUR_PROJECT_NAME 換成 wrangler.toml 中的名稱）
npx wrangler pages project create YOUR_PROJECT_NAME --production-branch master

# 6. 部署
npx wrangler pages deploy public --branch master
```

部署完成後，開啟 `https://<project>.pages.dev` 即可使用。

## 本地開發

```bash
npm install
npm run dev
```

預覽伺服器預設在 `http://localhost:8788` 啟動並支援熱重載。本地預覽使用暫存的 Miniflare D1（除非加上 `--persist-to`，否則資料不會保留）。請先套用本地 schema：

```bash
npx wrangler d1 migrations apply objekt-spin-tracker-db --local
```

## 設定

倉庫提供 `wrangler.toml.example` 作為設定範本。請複製為 `wrangler.toml` 並填入你的 D1 database ID。也請將 `name` 欄位改為你自己選擇的唯一 Cloudflare Pages 專案名稱——由於本應用沒有內建登入機制，若資料屬私人，請避免使用容易被猜到的 `*.pages.dev` 網址。

```bash
cp wrangler.toml.example wrangler.toml
```

`wrangler.toml` 內含你的 D1 database ID，已被排除在版本控制之外。完整設定步驟請見[部署至 Cloudflare](#部署至-cloudflare)。

## 部署至 Cloudflare

### 1. 驗證身分

將 Cloudflare API Token 設為環境變數：

```bash
export CLOUDFLARE_API_TOKEN="your-api-token"
```

或者使用 `npx wrangler login` 進行 OAuth 驗證。

### 2. 建立 D1 資料庫

```bash
npx wrangler d1 create objekt-spin-tracker-db
```

複製輸出的 `database_id` 並貼入 `wrangler.toml`：

```toml
[[d1_databases]]
binding = "DB"
database_name = "objekt-spin-tracker-db"
database_id = "xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx"
```

### 3. 套用資料庫 Schema

```bash
npx wrangler d1 migrations apply objekt-spin-tracker-db --remote
```

### 4. 建立 Pages 專案

將 `YOUR_PROJECT_NAME` 換成與 `wrangler.toml` 相同的唯一名稱：

```bash
npx wrangler pages project create YOUR_PROJECT_NAME --production-branch master
```

### 5. 部署

```bash
npx wrangler pages deploy public --branch master
```

### 6. 設定 D1 繫結（如有需要）

若部署後 API 回傳 500 錯誤，請到 Cloudflare Dashboard 手動確認 D1 繫結：
1. 前往 **Cloudflare Dashboard** > **Workers & Pages** > 選擇專案
2. **Settings** > **Functions** > **D1 database bindings**
3. 變數名稱：`DB`，選擇建立的 D1 資料庫

## 資料管理

請定期使用應用程式中的 **匯出 JSON 備份** 功能保存資料。D1 資料庫可在 Cloudflare Dashboard 的 Storage & Databases > D1 中檢視與管理。

如要從 JSON 備份還原資料，請使用應用程式中的 **匯入還原** 功能。

## PWA 安裝

- **Windows Chrome**：點擊網址列中的安裝圖示
- **iPad/iPhone Safari**：分享按鈕 > 「加入主畫面」
- 靜態資源（HTML/CSS/JS/圖示/字型）會由 Service Worker 快取以供離線載入，但**檢視資料與資料操作都需要網路連線**。離線開啟應用程式時會顯示載入失敗覆蓋層與重試按鈕。

## API 端點

所有端點由單一 `functions/api/[[path]].js` 處理，並包覆於 `functions/api/_middleware.js`（5 MB 請求體限制、以 D1 實作的每 IP 每分鐘 120 次限流、安全標頭、`Cache-Control: no-store`）。主要操作採**增量 CRUD**（單列寫入）；全量同步保留供備份匯入相容使用。

| 方法 | 路徑 | 說明 |
|--------|------|-------------|
| GET | `/api/data` | 取得全部資料 |
| POST | `/api/data` | 全量同步（匯入備份；驗證／過濾資料，中途失敗可還原先前資料） |
| POST | `/api/accounts` | 新增帳戶 |
| PUT | `/api/accounts/:id` | 更新帳戶 |
| DELETE | `/api/accounts/:id` | 刪除帳戶及其記錄 |
| POST | `/api/records` | 新增記錄 |
| PUT | `/api/records/:id` | 更新記錄 |
| DELETE | `/api/records/:id` | 刪除記錄 |

輸入規則（v3.8.2）：帳戶／記錄 ID 須符合 `^[a-zA-Z0-9_-]{1,200}$`；email 上限 320 字元、文字欄位上限 500 字元；`objektCount`／`spinCount`／`timerDuration` 須為非負整數；`result` 須為 `FCO`、`碎` 或 `PCO`；`pcoPosition` 須為 1-16 的整數；`time`／`timerEnd` 須為有效日期。重複 ID 回傳 409；新增記錄需有對應的既有帳戶。

## 安全性說明

- 本 API **刻意不內建使用者驗證**：放在前端的 API Key 對所有訪客都可見，無法提供實質保護（舊版 `X-API-Key` 機制已移除）。本專案是供每位使用者自行部署個人實例的自架範本，不要求任何存取控制。**可選建議**：若實例網址可能外洩，站點擁有者可自行在邊緣層使用 **Cloudflare Zero Trust Access**（Email／身分驗證策略）保護網站，而非把 Key 放回前端。
- API 路由的基本安全標頭由 `functions/api/_middleware.js` 發出，靜態資源則由 `public/_headers` 發出。目前尚未啟用 CSP，因為介面仍使用 inline `onclick` 與 inline style。
- 帶請求體的請求（`POST`／`PUT`／`PATCH`）必須帶 `Content-Length`；缺少的 chunked 請求會回 411，超過 5 MB 會回 413。

## 更新日誌

### [v3.8.2] - 安全強化

- **API 驗證**：統一帳戶／記錄與匯入的欄位驗證（型別、整數範圍、日期、`result` enum、`pcoPosition` 1-16）；重複 ID 回 409；新增記錄會確認帳戶存在；API 回應加上 `Cache-Control: no-store`
- **更安全的匯入**：無效資料的過濾規則與增量 CRUD 一致、重複 ID／孤兒記錄會被移除；匯入前建立快照，中途失敗時還原先前資料；前端等待伺服器成功後才替換本機資料，失敗時回報錯誤
- **中介層**：POST／PUT／PATCH 要求 `Content-Length`（否則 411）；D1 限流改為單一 `UPSERT ... RETURNING` 並定期清理舊記錄；新增 `0003_add_rate_limits.sql` migration
- **前端安全強化／UX**：`esc()` 現在會轉義引號；防禦性屬性轉義與數值強制轉換；主題初始化與首次繪製前的系統偏好 fallback 一致；觸控友善的匯出下拉選單；修正滾動勝率圖表最後一根柱子重複；前端匯入過濾與後端規則一致
- **PWA**：Service Worker 快取升至 v8，加入 GET/ok 快取防護與導航 fallback；manifest 加入 `id`/`scope`/`lang`、`orientation: "any"` 與專用 maskable 圖示；新增 `public/_headers`
- **文件**：修正 `--remote` migration 指令、離線行為描述，並同步公開發佈文件

### [v3.8.1] - 維護修正

- 預快取本地圖示與字型；將 Spin 提交流程統一為 `commitSpin()`
- Service Worker 快取升至 v7

### [v3.8.0] - 黑白單色終端機美學

- 以黑白高對比單色系取代藍色強調色，套用至所有 UI 元素
- 加入像素網格 SVG 背景與掃描線覆蓋，強化終端機氛圍
- 加入載入覆蓋層，含 5 秒 AbortSignal 逾時與錯誤重試
- 統一圖示系統為一致的 Unicode 符號，重新設計編輯表單
- 新增 CSS 自訂屬性，用於復古按鈕、循環分頁與停用按鈕狀態
- 為 SVG 每日圖表長條與 PCO 長條元素套用像素斜角樣式
- Service Worker 快取升至 v6

### [v3.7.0] - 進階分析面板

- 新增進階分析面板（工具列切換），內含五個統計模組：滾動勝率、每日波動、帳戶績效、PCO 位置分佈、PCO 爆發檢測（SPRT）
- 以 Wilson Score Interval 取代 Wald CI 估算 PCO 機率
- 加入 James-Stein 經驗貝氏收縮，用於每日失敗率與每帳戶 PCO 率排名（K=100）
- 加入 Dirichlet-Multinomial 貝氏熱圖，估算 4×4 PCO 位置後驗機率
- 加入 Wald SPRT 序貫檢定，即時偵測 PCO 爆發
- 加入動態 Y 軸滾動勝率圖表，採雙欄 flex 佈局
- 將每日波動升級為雙 Y 軸 SVG 折線＋長條圖，含信心加權線段
- 側邊欄恢復為簡潔的機率檢視
- Service Worker 快取升至 v5

### [v3.6.0] - 安全強化與 iOS PWA

- 加入安全中介層（D1 限流、請求體大小限制、安全標頭），強化 API 端點的輸入驗證與錯誤資訊脫敏
- API 錯誤訊息改為英文，前端提供繁體中文翻譯
- 以內聯主題注入與雙 theme-color meta 修正 iOS PWA 白閃，配合系統深／淺色模式
- 解鎖 iOS `:active` 按鈕狀態、恢復觸控按壓回饋並抑制點擊高亮
- 改善 `tickTimers` 容錯，加入錯誤隔離與循序同步
- 新增 `.gitattributes` 統一換行符號
- 以透明 PNG 變體取代應用程式圖示並加入 apple-touch-icon

### [v3.5.0] - 增量資料同步

- 以細粒度資源 API 操作（PUT/POST/DELETE）取代整批全量同步
- 新增專用輔助函式：syncAccount、createAccount、syncRecord、createRecord、delAccount、delRecord
- 每次使用者操作的 D1 寫入由 O(M+N) 全表刪除／重寫降為 O(1) 單列操作
- 僅保留全量 `save()` 供備份匯入相容使用
- 更新 `tickTimers`，只同步受影響的帳戶而非整個資料集

### [v3.4.0] - 像素斜角 UI 與 Fusion Pixel 字型

- 以 Fusion Pixel 12px Monospaced TC 取代 Electrolize 字型，停用字型平滑並啟用像素化圖片渲染
- 視覺設計大改：以 2px 實線邊框與 bevel 內陰影取代 Apple 風格圓角與模糊
- 所有按鈕與輸入框標準化為扁平斜角樣式，含按壓狀態
- 改以 `<link>` 標籤載入字型而非 CSS `@import`，提早發現資源
- 新增 CSS 自訂屬性（`--warn`、`--bevel-hi/lo`、`--glow`、`--fab-*`、`--warn`）
- 所有統計檢視的 PCO 數量顯示改用分數（`/ N`）格式精簡
- Service Worker 快取升至 v4，確保靜態資源更新

### [v3.3.0] - 帳戶停用、UI 精簡與 iOS 捲動鎖定修正

- 新增帳戶啟用／停用切換與持久化 D1 欄位，停用列淡化並隱藏操作按鈕
- 精簡 UI 佈局：減少卡片間距、收緊全域統計網格、最佳化行動斷點內距
- 統一統計卡片垂直對齊與迷你統計樣式
- 窄螢幕下隱藏停用帳戶列的刪除按鈕
- 以 position-fixed 搭配 safe-area-inset 重做 iOS Safari 的 body 捲動鎖定

### [v3.2.0] - 帳號代號系統、排序、詳情彈窗與 UI 大改

- 以數字帳號代號系統取代自由文字暱稱：自動建議、重複偵測、缺口警告與代號列索引
- 新增列表檢視多欄排序（帳號 ID、代號、Spin 次數、計時器、Objekt 數量、最後 Spin 時間），可切換升／降冪
- 新增帳戶詳情彈窗，可雙擊或按 Enter 開啟，顯示統計、每日／每月面板與分頁歷史
- 所有 UI 文字改為繁體中文
- 重新設計計時器欄位為堆疊的 Spin／倒數佈局，Spin 次數以顏色區分（滿／有／空）
- 重新平衡列表欄位比例，加入窄視埠溢位／省略號處理
- 重構 CSS 為自訂屬性間距系統（`--space-1` 至 `--space-10`）
- 以 `:focus-visible` 外框與增強視覺對比改善鍵盤無障礙
- 窄螢幕隱藏輔助操作按鈕，僅保留主要 Spin 按鈕

### [v3.1.0] - 列表檢視、鍵盤快速鍵與搜尋

- 新增試算表風格列表檢視作為卡片版面的替代方案，並以記憶體保存檢視偏好
- 實作鍵盤導覽與 Spin 記錄：方向鍵與數字快速鍵選擇帳戶，F/S/P 鍵快速記錄 FCO／Break／PCO 結果，Shift 修飾鍵標記 PCO
- 新增跨帳號 ID、暱稱、email、裝置欄位的即時搜尋過濾
- 新增確認列與 Y/N 鍵盤輸入，避免誤記錄 Spin
- 新增 toast 通知系統，提供不干擾操作的回饋
- 新增響應式列表欄位佈局，窄視埠自動隱藏欄位

### [v3.0.0] - 遷移至 Cloudflare Pages + D1

- 由 Railway（Express + PostgreSQL）遷移至 Cloudflare Pages + Functions + D1
- 資料庫改用 D1（伺服器端 SQLite），免費方案足以個人使用
- 前端零變更，保留所有渲染邏輯
- 新增 PWA 圖示與 Service Worker 註冊
- 部署改以 `wrangler pages deploy` 搭配 API Token

### [v2.1.0] - PostgreSQL 持久化與行動側欄重構

- 引入 PostgreSQL 作為正式資料庫，避免容器重建造成資料遺失
- 雙模式資料庫轉接器：本地開發用 SQLite、正式環境用 PostgreSQL
- 行動側欄改為由浮動按鈕觸發的抽屜

### [v2.0.0] - 後端 + PWA 跨平台重寫

- 新增 Node.js + Express + SQLite 後端
- 前端轉型為可安裝至主畫面的 PWA
- 跨裝置資料同步
- 一鍵 JSON 備份遷移至資料庫

### [v1.5.1] - 側欄佈局調整

- 修正 PCO 日誌區塊邊框重疊問題
- 重新排序側欄模組位置

### [v1.5.0] - PCO 記錄管理與位置追蹤

- 新增 PCO 位置（1-16）追蹤與編輯支援
- 側欄 PCO 記錄分頁顯示

### [v1.4.0] - Excel 匯出與隨機工具

- 新增 Excel 匯出（SheetJS），含帳戶總覽與 Spin 明細工作表
- 側欄新增隨機數字產生工具

### [v1.3.0] - 側欄生態系與機率計算

- 修正右側側欄（1300px 以下自動適應版面）
- 機率統計面板（掉落率、PCO 出現率、PCO 命中率）

### [v1.2.0] - 多維度統計擴充

- 全域與單帳戶每日統計面板
- 可折疊的月度統計面板
- PCO 出現次數追蹤

### [v1.1.0] - Apple 設計語言視覺大改

- Apple SF Pro 字型、純白／純黑配色
- Apple 風格陰影、圓角與動畫
- 響應式版面最佳化

## 授權

MIT
