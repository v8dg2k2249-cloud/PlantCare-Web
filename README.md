# 植日 1.0.0

以 HTTPS 或 localhost 提供根目錄靜態檔案。iPhone 請用 Safari 加入主畫面。首次連線後等候快取完成。更新後關閉所有舊分頁再開啟。更新任何前端資源時同步更改 sw.js 快取版本。

沿用 IndexedDB plantcare-web 第 1 版的 data / plants，增加同一儲存區內的 revision 防止新版分頁互相覆蓋。請先備份，避免舊版與新版同時編輯。設定時間另存於 localStorage，行事曆事件需另行管理。JSON 包含照片及紀錄，還原會替換本機資料。

淡水固定座標使用 [Open-Meteo](https://open-meteo.com/) 免費非商業預報，無需定位。天氣及選用的模型下載會向供應商揭露 IP，無照片上傳。關閉 App 後的提醒由行事曆執行，需確認匯入與通知權限。

## AI 的範圍

[CLIP ViT-B/32 量化版](https://huggingface.co/Xenova/clip-vit-base-patch32) 與 [ONNX Runtime Web](https://github.com/microsoft/onnxruntime) 以 MIT 授權提供。按需下載約 100 MB，雜湊校驗後使用 WebAssembly。快取可能被系統清除。只比對兩張參考圖、六個植物描述與五種外觀，差距小於 0.025 時不排名。門檻為保守顯示規則，未以獨立資料校準。請勿據此直接用藥。參考照片來源與 CC BY-SA 4.0 授權見設定。

執行 `node test.cjs` 檢查基本策略與備份格式。重建向量時將上述模型的 tokenizer、設定與量化文字和影像 ONNX 權重放在 /tmp/clip 原有子目錄結構，使用 @huggingface/transformers 3.7.2、onnxruntime-node 和 sharp 執行 `node embeddings.mjs > vectors.json` 及 `node reference-embeddings.cjs`。向量為 L2 正規化乘以一萬後取整。
