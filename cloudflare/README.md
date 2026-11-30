# Thai Fun 2.0 — AI 教練架構與安全說明

## 與舊 AI 翻譯的關係

- 原本：`thai-ai-test` Worker `/api/learn` 負責翻譯與句子分析。
- 新增：`thai-fun-coach-2` Worker `/api/coach` 提供可選的學習建議。
- **新 Worker 不覆寫舊 Worker。** AI 服務失敗不影響詞庫與本地測驗。

## Tool Use 與 Planning 的真實範圍

`getReviewPlan()` 是可重現的 JavaScript 固定規則。

使用者明確按「請 AI 教練給我建議」時，Worker 呼叫 Llama 模型，要求其選擇以下一項工具，再由程式執行：

| 工具 | 可取得的資料 |
| --- | --- |
| `find_weak_words` | 本次傳送摘要中較弱的單字 |
| `find_example_sentences` | 已收錄且由前端挑出的相關例句 |
| `build_study_plan` | 基於固定分數規則的複習安排 |

Worker 驗證模型回傳的工具名稱在白名單內，再執行內部函式取得資料，交給模型產生繁體中文建議。這稱為**模型選工具的單步工具使用（bounded Tool Use）**，不是完整自主多輪 Agent。記錄這項區分可準確回應助教意見。

## API 限制與資料最小化

- 允許來源：`https://linfish113-2.github.io`。
- 路徑：POST `/api/coach`。
- 只傳最多五詞、三句及最近一次分數；不傳完整查詢歷史／收藏。
- 對不合法或過大的請求拒絕處理。
- Cloudflare Rate Limiting 綁定：`COACH_LIMITER` 每來源 IP 每分鐘 4 次；`COACH_GLOBAL` 全部每分鐘 30 次。限流採平台原生機制，不等同於已能防範所有濫用或所有帳戶額度消耗。
- 回應包含所使用工具名稱及 AI 參考警告。
- Worker 原始碼位於 `cloudflare/ai-coach-worker.js`，供助教追溯。
- 客戶端沒有私有 AI API 金鑰。

## 驗收狀態

Cloudflare Worker 已上傳並部署，綁定的 AI 和兩組 Rate Limiting 已確認存在；前端程式已串接 Worker。尚未完成可重現的端到端生成式模型請求驗收，因此不能保證模型在所有免費額度或服務狀態下都能成功生成建議。當 API 未成功時，前端應顯示規則式備援內容。

健康檢查與檢查 endpoint：
- `GET /health`
- `GET /self-check`

注意：公開入口僅用於提供基礎狀態；**不能**以 GET 健康檢查通過代替實際 POST 與模型結果驗收。


## 2026-11-30 翻譯服務升級

由於舊版翻譯服務在實際測試中，針對「我想喝水」回傳了錯誤的泰文與中文內容，已建立另一個獨立的 `thai-fun-translate-2` Worker，使用 `@cf/google/gemma-4-26b-a4b-it` 模型，更新了 Prompt 及 JSON 欄位、句子詞彙包含關係的驗證；GitHub 前端改用新翻譯 API，並保留原 Worker 不覆寫供追溯。

新翻譯服務提供 `POST /api/learn`，原始碼在 `cloudflare/ai-translate-worker.js`。綁定 `TRANSLATE_LIMITER` 單來源 5 次／分鐘、`TRANSLATE_GLOBAL` 全部 35 次／分鐘。

**實際連線測試**：由公開網站同源發送「我想喝水」取得 HTTP 200，正確回傳 `ฉันอยากดื่มน้ำ`、「我想喝水」，並分出 `ฉัน`、`อยาก`、`ดื่ม`、`น้ำ`。但單一測試成功不能證明其他所有翻譯都正確，仍需泰語使用者驗收。

## 2026-11-30 進階 API

- AI 教練 Worker 新增 `POST /api/quiz`：接收最近一次測驗成績及最多 20 個固定詞庫候選；模型只回傳五個要測的泰文，後端確認選出的五個詞均在候選內、無重複。所有中文標準答案由前端內建詞庫產生。
- 翻譯 Worker 新增可選 `model: "qwen"`，對應 `@cf/qwen/qwen3.8-27b`，預設仍是 Gemma 4。若 Qwen 和 Gemma 4 產出不同泰文則 HTTP 422，避免未核對的實驗翻譯直接當教材。
- 兩個 Worker 沿用原本的 Origin、Body 限制與 Cloudflare 原生 Rate Limiting 綁定。第三方 Google 翻譯只在使用者點擊後由瀏覽器開啟，本站不代理第三方音訊或偷偷傳送文字。
- 本 repo 的 `quality/translation-benchmark-20261130.md` 記錄 20 例真實模型推論；不能將輸出文字一致性視為泰語母語者認證。
