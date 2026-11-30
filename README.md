# Thai Fun 2.0 — 個人化泰文學習網站

國立臺北大學經濟學系期末專案。由第五週 Vibe Coding 作品 **Thai Fun** 延伸，提供泰文初學者單字、句子拆解、翻譯、發音及個人化複習。

- 🌐 [開啟 Thai Fun 網站](https://linfish113-2.github.io/thai-fun-learning/)
- 💻 [原始碼](https://github.com/Linfish113-2/thai-fun-learning)
- 📋 [測試與驗收說明](THAI_FUN_2_TEST_PLAN.md)

## 功能

### 第五週既有功能
- 50 個泰文單字、15 個情境句子；泰中英對照、羅馬拼音及詞彙卡片。
- Web Speech API 泰文正常與慢速朗讀（依瀏覽器和裝置的語音引擎）。
- 收藏、查詢歷史、五題三選一互動測驗、錯題重新練習。
- Cloudflare Workers AI 翻譯與句子分析試用（AI 生成內容待語言核對）。

### Thai Fun 2.0 新增
- **逐詞學習統計**：保存每個詞的答題次數、答對次數、累積答錯次數、連續答對次數及最後作答時間。
- **今日推薦複習**：依最新一回合分數套用固定規則，優先安排錯題或尚未練習詞彙，並連結內建 15 句中的相關句子。
- **個人化五題測驗**：一鍵使用推薦詞庫練習，同一回合不重複出題；錯題不足五個會補題。
- **完整新回合答題紀錄**：保存每題選擇、正確答案及正誤，供後續分析。
- **進階 AI 教練（可選）**：模型選擇一個受限工具，再根據工具結果產生繁體中文建議，失敗時保留規則式備援。
- **學習分析與 JSON 備份**：顯示逐詞正誤統計並下載本機紀錄備份。
- **舊資料相容**：保留原本 localStorage key，不會清除舊收藏及測驗紀錄；不會虛構舊回合的逐題統計。

## 推薦規則（非自主 Agent）

| 最近一次測驗 | 優先推薦 |
| --- | --- |
| 尚未測驗 | 五題尚未練習詞彙 |
| 0～2 / 5 | 三題待加強詞彙＋其他新詞 |
| 3～4 / 5 | 兩題待加強詞彙＋其他新詞 |
| 5 / 5 | 五題尚未練習詞彙 |

不足時以其餘詞彙補足五題。曾答錯的次數永久累積於統計，但連續兩次答對後可暫時不列為弱點（目前待複習錯題清單仍可清除或再次作答）。

**請勿把此規則式推薦描述為由模型自主選用工具的 Agent。** 額外的 AI 教練只做受限的單步模型選工具，不是完整自主多輪 Agent；教材答案始終以內建詞庫為準。

## 技術與資料

前端：單一 `index.html`（HTML、CSS、JavaScript） · 部署：GitHub Pages · 紀錄：localStorage · 發音：Web Speech API · AI 試用：Cloudflare Workers AI。

資料只儲存於使用者目前瀏覽器，不跨裝置同步；清除瀏覽器資料可能導致學習紀錄遺失。AI 服務可能有額度與安全限制，請勿輸入私人敏感資訊。教材翻譯、羅馬拼音及語音自然度仍須配合可靠詞典或泰語使用者核對。

## 開發與驗收

- [期末成果報告](FINAL_PROJECT_REPORT.md)
- [測試與驗收清單](THAI_FUN_2_TEST_PLAN.md)
- [泰文教材核對紀錄](THAI_CONTENT_AUDIT.md)
- [新 AI 教練架構及安全限制](cloudflare/README.md)
- [AI 教練原始碼](cloudflare/ai-coach-worker.js)
- [自動化品質測試](tests/quality.test.mjs)

仍須真人瀏覽器、跨裝置發音與完整語言品質驗收。


## 2026-11-30 進階版成果與後端

- 規則式推薦延伸到內建句子、AI 模型選工具的單步教練、逐詞學習分析與 JSON 備份。
- 新版 AI 翻譯：`cloudflare/ai-translate-worker.js`（Gemma 4，格式驗證與頻率限制）。原版翻譯曾出現語言品質錯誤，因此新版改用獨立 Worker；仍需人工核對泰文自然度。
- 新版 AI 教練：`cloudflare/ai-coach-worker.js`，同樣保留規則式備援。
- GitHub Actions 自動執行 `tests/quality.test.mjs`（八項檢查）。
- 詳細驗收見 `THAI_FUN_2_TEST_PLAN.md`；語言限制見 `THAI_CONTENT_AUDIT.md`。
