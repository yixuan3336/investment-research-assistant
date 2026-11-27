# 待決事項與外部依賴

## Cloudflare Worker 首次部署

- **狀態：** 等待帳戶設定；2026-11-27 的 `37530dc` Worker workflow 已通過全部 20 項測試，但部署步驟因 secrets 未設定而失敗。
- **原因：** Cloudflare API token、Account ID 與 OpenAI API key 必須由 repository 管理者透過 GitHub Actions secrets 提供。這些憑證不可從程式碼或公開 repository 推知。
- **推薦：** 在 repository Settings → Secrets and variables → Actions 新增 `CLOUDFLARE_API_TOKEN`、`CLOUDFLARE_ACCOUNT_ID`、`OPENAI_API_KEY`，確認 OpenAI 用量限制後，再從 Actions 手動執行 **Deploy analysis API to Cloudflare Workers**；取得 Worker 網址後填入網站設定。
- Worker 現在也會由 Wrangler 部署時建立 `ANALYSIS_RATE_LIMITER` binding（每 IP 每 60 秒 8 次，近似分地點計數）。首次部署需要 token 有部署 Workers 與建立 Rate Limiting binding 的權限。
- **可先完成的部分：** Worker 代號辨識、API 請求上限與部署前測試已完成；等 secrets 設妥即可由現有 workflow 發布。

## 行情資料的公開展示授權

- **狀態：** 未確認；這是 API 首次公開前仍待處理的資料來源風險。
- **發現：** Worker 直接抓取 `query1.finance.yahoo.com/v8/finance/chart/`，repository 沒有 Yahoo API credentials、資料授權或服務水準協議。Yahoo 一般服務條款限制未經明確事前許可的自動化資料蒐集，Yahoo API 條款也限定使用授權 API credentials。這表示目前展示權與穩定性尚未獲確認；這是對公開條款與現有實作的風險判讀，不是法律意見。
- **推薦：** 邀請大眾使用或商用前，先取得 Yahoo 書面許可；若無法取得，改用合約明確允許公開展示／再展示的行情供應商，確認市場涵蓋、延遲、費用與來源標示要求後再接入。
- **參考：** [Yahoo Terms of Service](https://legal.yahoo.com/us/en/yahoo/terms/otos/index.html)、[Yahoo API Terms](https://legal.yahoo.com/us/en/yahoo/terms/product-atos/apitnc/index.html)、[Yahoo Developer Guidelines](https://legal.yahoo.com/us/en/yahoo/guidelines/ydn/index.html)。
- **可先完成的部分：** 不需更換供應商即可完成的輸入驗證、回應引用和速率限制已推進；正式供應商選擇與取得書面授權需由 repository 管理者決定。

## AI API 使用費

- **發現：** OpenAI 官方定價頁列出 web search 工具按呼叫計費，並另計模型輸入／輸出 token 與搜尋內容 token；模型及價格會變動。[目前定價](https://platform.openai.com/pricing/)。
- **推薦：** 在 OpenAI 專案中啟用用量告警與支出限制，先以小流量觀察每次分析費用；目前每 IP 每分鐘 8 次是近似防濫用限制，並非月費上限。
- **可先完成的部分：** 已限制請求大小、訊息長度、AI 輸出 token、上游逾時和單 IP 請求頻率；實際每次成本仍需使用者帳戶啟用後才能量測。
