# Thai Fun 2.0 — 50 個 WAV 音檔公開驗收（2026-11-30）

## 完成結果

- GitHub Actions 生成任務：**成功**。[查看生成工作](https://github.com/Linfish113-2/thai-fun-learning/actions/runs/46365771951)
- `audio/manifest.json`：**50 個泰文字 → 50 個 WAV 路徑**。
- GitHub 主分支：**50 個 WAV 檔案已提交，合計約 1.25 MB**。
- GitHub Pages：音檔版本 [部署成功](https://github.com/Linfish113-2/thai-fun-learning/actions/runs/46365901251)。
- 前端測驗：五題都提供「▶ 聽題目（音檔）」及「◁ 慢速聽題」，可在**作答之前**播放同一個泰文字的正常或慢速版。慢速依設定採 0.50×／0.68× 音訊播放倍率。
- 音檔遺失或無法播放時，程式改用瀏覽器泰語語音合成；裝置仍無泰語語音時可由使用者自行開啟第三方發音網站。

## 正式網站公開測試

使用隔離 Chrome 實際開啟 `https://linfish113-2.github.io/thai-fun-learning/`，以 `fetch()` 下載以下 5 個抽樣音檔、檢查 WAV 的 `RIFF` 檔頭，並使用瀏覽器 `Audio` 的 `loadedmetadata` 驗證可解碼：

| 路徑 | HTTP | MIME | 檔案大小 | Chrome 音訊長度 |
| --- | --- | --- | --- | --- |
| `audio/word-01.wav` | 200 | `audio/wav` | 23,084 bytes | 0.72 秒 |
| `audio/word-08.wav` | 200 | `audio/wav` | 36,908 bytes | 1.152 秒 |
| `audio/word-17.wav` | 200 | `audio/wav` | 19,500 bytes | 0.608 秒 |
| `audio/word-33.wav` | 200 | `audio/wav` | 26,156 bytes | 0.816 秒 |
| `audio/word-50.wav` | 200 | `audio/wav` | 20,524 bytes | 0.64 秒 |

GitHub Actions 在完成時亦逐一檢查全部 50 個檔案能透過 Python `wave` 解碼、具有正確取樣率與有效樣本數。

## 聲音來源、授權與限制

採用 [facebook/mms-tts-tha](https://huggingface.co/facebook/mms-tts-tha)（Meta 的 MMS 泰文語音合成模型），依其 **CC BY-NC 4.0** 授權僅供非商業教學用途，請保留署名與授權標示。模型權重不包含在本 GitHub 儲存庫中。

**重要：** 這些是真正可播放的 AI 生成 WAV 音檔，但**不是泰語教師或母語者親自錄音**。格式、資源下載、瀏覽器可解碼均已驗證；**聲調與自然度仍需熟悉泰語者實際聽辨**，不能把 WAV 格式檢查視為發音品質認證。
