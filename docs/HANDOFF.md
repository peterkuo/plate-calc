# 專案交接（plate-calc｜槓鈴配重計算機 Barbell Plate Calc）

> **狀態：本機已驗收提交，待 GH 發布員單線建倉與 Pages 發布**

## 目標與使用情境
- Top 100 榜單 #083（健康健身與醫療照護），對標全球熱門 App Barbell Rack / Plate Calculator。
- 80/20 純淨核心：免付費、零廣告、零後端、免登入、3 秒即開；輸入目標重量秒算單邊槓片組合（kg/lb）、等比例彩圖、即時單位換算、熱身遞增表、反算總重、健身房槓片庫存與 JSON 備份匯出匯入。
- 裝置優先順序：一般全裝置工具，行動裝置單手大拇指操作優先（`390×844` 首屏完整顯示目標總重、彩圖、單邊槓片明細與 `−/+` 步進輸入），桌面（`1280×800`）採雙欄平衡排版。

## 使用者已確認的偏好、專案例外及原因
- 使用者當次明確授權一次完成：從零實作、自動化測試驗收、本機 Git 首次提交（分支 `main`）、填妥 `tools/directory-names.json` 18 語系名稱、登記 Local `catalog.mjs` 並釋放鎖。
- **嚴守新 App 首發 GH 單線解耦鐵律**：本對話未執行 `gh repo create`、未等待 `gh-throttle.mjs`、未推送 GitHub、未修改公開 `webApps` 目錄；後續統一由常駐窗口「**GH 發布員**」單線排隊處理。
- **領域分類**：(C) 可泛化工具（公開清單不標記 `data-region`）。
- **分享配置（R053）**：分享配置鈕置於「？」頂端（連同 `#language` 語言選單，符合 R100 頂列減肥），輸出含可讀摘要與 `#u=&w=&b=&c=` 深層連結；主頁單邊配重列保留低調「複製」鍵。
- **版號標記**：`version.js` 為 `const RELEASE = 'v001';`，頁首顯示 `v001 · Beta by TaiOne`（R042 純文字不可點擊）。

## 檔案分工、資料保存、版本與快取機制
- `index.html`：主頁面結構、Open Graph、Top Layer Toast (`popover="manual"`)、`?` 說明對話框。
- `style.css`：無印風格低彩度設計 Token、`env(safe-area-inset-top)` 安全區間距、RWD 雙欄與窄螢幕排版、RTL 邏輯屬性與 `prefers-reduced-motion`。
- `engine.js`：純計算引擎（整數 milli-units 防浮點誤差、貪婪＋二進位拆分有界背包 DP 備援、單位換算、熱身遞增表、反算總重、URL hash 編解碼、狀態與庫存淨化）。
- `app.js`：SVG 等比例槓袖配重圖、互動控制、Undo Toast（R099）、JSON 匯出／匯入、鍵盤快捷鍵（`?` / `Esc` / `ArrowUp` / `ArrowDown`）與全域錯誤自救提示。
- `locales.js`：18 語系完整翻譯（繁中、英文與其餘 16 語系）。
- `site.js`：Service Worker 更新分離（瀏覽器自動查版 vs 安裝版手動檢查）與 GoatCounter（僅限 `https://peterkuo.github.io/plate-calc/`）。
- `sw.js`、`download.js`、`versions.js`、`version.js`：沿用 `webapp-kit` 標準契約。
- `tools/`：`icons.mjs`（純 Node SDF 反鋸齒槓鈴槓片圖示）、`offline.mjs`、`prepare-preview.mjs`、`preview.mjs`、`history.mjs`、`verify.mjs`、`directory-names.json`（18 語系已填妥）。
- `tests/engine.test.mjs`：計算引擎單元測試。
- `localStorage` 鍵：`plate-calc.language`、`plate-calc.state.v1`（含 `schemaVersion: 1`，全部讀寫包 `try/catch` 並具損毀自動自癒）。

## 單檔離線版產生與驗收、授權和素材來源
- 以 `node tools/prepare-preview.mjs` 產生 `offline.html`（內嵌 CSS/JS 與完整 MIT `LICENSE`，無外部 CDN，僅保留 `#feedback` 精確前綴與 `#moreApps` 精確網址白名單）。
- 圖示由 `tools/icons.mjs` 以純數學自行繪製（無第三方圖片或字型）。詳見 [RIGHTS.md](RIGHTS.md)。

## 本次更新的通用偏好與範本同步狀態
- 依據 `webapp-kit` 2026-12 最新規範建立（含 R034、R042、R053、R098、R099、R100、R102、全站意見許願箱入口與 `.webapp-kit` 基準）。

## 共用 webApps.html 與 GitHub 公開 webApps 目錄各自的登記及驗收狀態
- **Local `webApps.html`**：已登記並執行 `catalog.mjs --refresh`（待本機清單刷新後核實）。
- **GitHub 公開 `webApps` 目錄**：**尚未登記（待 GH 發布員單線建倉、Pages 驗收後投遞 `directory-queue`）**。
- **公開清單建議文案草稿（供發布時確認）**：
  - 繁中：`輸入目標重量秒算單邊槓片組合（kg/lb）、視覺化彩圖與熱身遞增表，零廣告離線可用。`
  - EN: `Instant per-side barbell plate math (kg/lb), visual sleeve diagram, and warm-up ramp. Offline & ad-free.`

## 本機預覽、測試、建置及發布指令
```sh
node tools/icons.mjs
node tools/prepare-preview.mjs
node --test tools/verify.mjs tests/engine.test.mjs
node tools/preview.mjs
```
- 發布步驟（交由 GH 發布員單線執行，勿於開發對話執行）：建立公開 Repo `<owner>/plate-calc` → 推送 `main` → 啟用 Pages (`main` 根目錄) → 驗收線上網址與 `version.js` → 投遞 `directory-queue`。

## GitHub 儲存庫、分支、Pages 來源、正式網址
- 預期儲存庫：`<owner>/plate-calc`（**尚未建倉**）
- 本機分支：`main`（已完成首次提交，無 remote）
- 預期 Pages 來源：`main` 根目錄（`/`）
- 預期正式網址：`https://peterkuo.github.io/plate-calc/`

## 如何查核線上版本與本機待發布內容
- 本機目前為 `v001 · Beta`，尚未推送至遠端。發布後可比對 `git rev-parse HEAD` 與 `git ls-remote origin refs/heads/main`，並開啟 `https://peterkuo.github.io/plate-calc/version.js` 核對 `v001`。

## 統計、搜尋驗證及索引狀態
- GoatCounter 統計程式已載入且限定 `origin === 'https://peterkuo.github.io'` 與路徑 `/plate-calc/`（模擬測試已通過；正式站尚未上線）。
- Google Search Console：尚未驗證（待發布後視需求處理）。

## 已測項目與結果、實機待測項目
- **已完成本機自動化驗收（2026-12-26）**：
  - `node --check *.js`：全部 JS 語法零錯。
  - `node --test tools/verify.mjs tests/engine.test.mjs`：**25/25 通過**（含 18 語系、`directory-names.json`、`offline.html` 一致性、`#feedback`／`#moreApps` 白名單、SW 預快取、GoatCounter 隔離、歷史版本封存安全性、整數計算／DP 備援／單位換算／熱身遞增／反算／hash 淨化）。
  - `webapp-kit/tools/stability-lint.mjs plate-calc`：**PASS（0 error, 0 warn）**。
  - `webapp-kit/tools/stability-smoke.mjs plate-calc`：**PASS（5/5 gates）**。
  - 無頭 Edge CDP 完整煙霧與排版驗收：桌面 `1280×800`（`en`）、手機 `390×844`（`zh-TW`、`de` 最長字、`ar` RTL）、橫向 `844×390` 全數 **PASS**（零水平溢位、首屏完整顯示核心操作區、全可見控件 `elementFromPoint` Hit-Test 通過）；主流程（`100 kg → 105 kg → 230 lb → 反算 225 lb → 重整保留`）、庫存重置 Undo Toast、Help 彈窗（18 語系＋`auto`、`#feedback`、`#moreApps`）及 `file://` 實開 `offline.html` 皆 **0 `console.error` / `pageerror` / HTTP 錯誤**。暫存 CDP 腳本已刪除。
- **實機待測**：iPhone / iPad Safari 加入主畫面與頂部安全區實測、Android Chrome 安裝與多捷徑表現、實機複製貼上與原生分享選單。

## 已知限制與下一步
- 目前為 `Beta` 試作版，轉正（移除 `Beta` 標記）前須完成 5 角色黑盒假人驗貨（Persona QA）。
- 下一步：由「**GH 發布員**」接手單線建倉 `plate-calc`、推送 `main`、啟用 Pages、驗收正式站並投遞 `directory-queue`。

## GitHub 發布紀錄（GH 發布員）
- **發布時間**：2026-12-26T18:06:53.575Z
- **GitHub 儲存庫**：https://github.com/peterkuo/plate-calc（Public，分支 `main`）
- **Pages 來源**：`main` 根目錄（`/`）
- **正式網址**：https://peterkuo.github.io/plate-calc/
- **發布版號**：v001
- **公關佇列**：已透過 `publish-app.mjs plate-calc --sync --queue` 投遞至 `webApps` 待合批收錄。
