# 待決事項與外部依賴

## Cloudflare Worker 首次部署

- **狀態：** 等待帳戶設定；2026-11-27 的 Worker workflow 已成功通過代號測試，但部署步驟因 secrets 未設定而失敗。
- **原因：** Cloudflare API token、Account ID 與 OpenAI API key 必須由 repository 管理者透過 GitHub Actions secrets 提供。這些憑證不可從程式碼或公開 repository 推知。
- **推薦：** 在 repository Settings → Secrets and variables → Actions 新增 `CLOUDFLARE_API_TOKEN`、`CLOUDFLARE_ACCOUNT_ID`、`OPENAI_API_KEY`，確認 OpenAI 用量限制後，再從 Actions 手動執行 **Deploy analysis API to Cloudflare Workers**；取得 Worker 網址後填入網站設定。
- Worker 現在也會由 Wrangler 部署時建立 `ANALYSIS_RATE_LIMITER` binding（每 IP 每 60 秒 8 次，近似分地點計數）。首次部署需要 token 有部署 Workers 與建立 Rate Limiting binding 的權限。
- **可先完成的部分：** Worker 代號辨識、API 請求上限與部署前測試已完成；等 secrets 設妥即可由現有 workflow 發布。
