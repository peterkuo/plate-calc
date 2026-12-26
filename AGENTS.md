# plate-calc 專案規則

此為獨立的 GitHub Pages 純靜態 Web App（槓鈴配重計算機 Barbell Plate Calc，Top 100 #083）。開工前讀相鄰 `../webapp-kit/AGENTS.md` 及其共用章節；無法存取時讀 [完整規則快照](docs/WEBAPP-RULES.md)。本專案使用繁體中文溝通，公開 README 與預設 HTML 使用英文。

- 每次開工依序讀本檔、`README.md`、`docs/HANDOFF.md`、`docs/KNOWLEDGE.md`（嚴守第一、二層不擅改真人原話與憲法）、`docs/RIGHTS.md` 與 Git 工作區，嚴格隔離不主動讀其他專案。
- **核心定位（80/20 純淨版）**：零廣告、免登入、零後端、零外部執行期 CDN，支援 18 語系（繁中＋英文優先打磨），開箱預設 `100 kg / 20 kg 男標準槓`（單邊 `25 + 15 kg` 彩圖立即可見）。
- **領域與地區分類**：屬 **(C) 可泛化工具**（全球通用 kg/lb 計算），公開清單不加硬地區限定 `data-region`。
- **分享按鈕配置（R053）**：主畫面守住 80/20 極簡，分享配置按鈕（含可讀摘要與 `#u=&w=&b=&c=` 參數連結）收在「？」說明頂端；單邊配重明細保留低調「複製」鍵。
- **版號與發表標記**：`version.js` 維持 `const RELEASE = 'v001';`，頁首顯示 `v001 · Beta by TaiOne`（純文字不可點擊，R042）。Beta 轉正式版前須先通過 5 角色黑盒假人驗貨（Persona QA）。
- **內部計算基準**：`engine.js` 一律採整數 milli-units（`SCALE = 1000`）計算以避免浮點誤差，並於有限庫存下以二進位拆分有界背包 DP 作貪婪解失敗之精確備援。
- **統計與隱私**：GoatCounter 僅在 `https://peterkuo.github.io/plate-calc/` 連線且頁面可見時送出固定路徑 `/plate-calc/`，本機、離線與下載檔絕不送出統計。
- **新 App 首發 GH 單線解耦**：本機完成驗收與首次提交後，由常駐窗口「GH 發布員」單線建倉、推送、啟用 Pages 並投遞 `directory-queue`。
- 交付內容修改後於本目錄執行：
  ```sh
  node tools/prepare-preview.mjs
  node --test tools/verify.mjs tests/engine.test.mjs
  node tools/preview.mjs
  ```
