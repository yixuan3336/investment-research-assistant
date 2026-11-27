# 專案經驗與可重用做法

## Worker 內的股票代號辨識

- **觀察：** 把所有大寫英文單字當成股票代號，會將一般英文提問中的 `WHAT`、`ARE` 等字送去查行情，浪費請求並污染模型收到的資料。
- **做法：** 將代號解析抽成無副作用的純函式；公司名稱與常用代號使用明確別名，未列入別名的代號只接受 `$TICKER` 明確格式，並支援台股數字代號與 `.TW`／`.TWO` 後綴。多輪上下文只合併近期使用者訊息，不讀取助手文字。
- **驗證：** 用 Node.js 內建 `node:test` 覆蓋中文別名、大小寫、交易所後綴、自然語句、年份、多輪追問和最多四個查價標的；Worker 部署前先跑此測試。
- **適用範圍：** 適合目前以明確別名和常見台股／美股代號為主的輕量 Worker。新增市場或公司時同步加別名和測試；若需廣泛支援全球代號，應改用有來源與更新流程的金融商品主檔，不能只不斷擴大猜測式正則。

## 部署狀態的判讀

- **觀察：** 路線圖中的「workflow 已建立」不代表服務已發布；Pages workflow 首次失敗、之後手動執行成功，才能確認設定與發布流程生效。Cloudflare 首次部署則需要帳戶 secrets，不能由程式碼提交取代。
- **做法：** 更新部署待辦前先查看 Actions 執行結果，將已成功驗證的環境步驟打勾；缺少外部帳戶資訊時，在 `decision.md` 留下明確推薦與所需使用者行動，繼續其他獨立工作。
- **適用範圍：** 適用於此專案所有 Pages、Cloudflare 和 Actions 發布工作，以及需要雲端帳戶或 secrets 的路線圖項目。

## 公開 API 的請求與費用界線

- **觀察：** 公開聊天端點會接收任意 JSON；只檢查 `Content-Length` 不足以限制實際串流大小，單則訊息也可能過長。外部行情或 AI 服務若無逾時，會拖長 Worker 請求。
- **做法：** 在解析 JSON 前以串流讀取並限制總位元組數，同時限制訊息長度、保留最近八則有效訊息、將投資期間與風險偏好限制為介面提供的固定值、設定 AI 輸出 token 上限，並對行情和 AI 請求設逾時。遇到無效或超限輸入，回傳可理解的 4xx 錯誤。
- **驗證：** Node.js 內建測試涵蓋超大 `Content-Length`、超大實際內容、過長單則訊息、無效 JSON、訊息數量截斷，以及不接受任意偏好文字；同一組測試由 Worker 部署 workflow 執行。
- **適用範圍：** 適合目前低流量 MVP 的基本防護，能限制單次請求成本與等待時間；無法替代 Cloudflare Durable Objects、Turnstile 或其他持久化濫用防護，也不能保證 API 費用上限。

## Worker 的每用戶頻率限制

- **觀察：** Worker isolate 內的記憶體計數會在 isolate 重啟或流量分散後失效。Cloudflare Rate Limiting binding 可將設定接到平台層，但其計數仍是每地點近似值，且共享 IP 可能造成多位使用者共用同一額度。
- **做法：** 對未登入 MVP 用 Cloudflare `ANALYSIS_RATE_LIMITER` binding，以 Cloudflare 提供的 client IP 為 key，設定每 60 秒 8 次；拒絕時回 429 和 `Retry-After`。binding 故障時採 fail-closed，回 503，避免未受限地繼續呼叫付費上游。
- **驗證：** 單元測試確認每次呼叫傳入 client key、拒絕結果不放行、binding 缺少或失敗時拒絕處理；部署 workflow 會執行測試。
- **適用範圍：** 適合無帳號 MVP 的基本濫用抑制。若要精確的全域配額或依帳號計費，應採同一 Durable Object 的持久化原子計數；若要區分共享網路中的個別使用者，則需加入登入或 Turnstile 身分訊號。

## Responses API 的網頁引用顯示

- **觀察：** Responses API 的 `output_text` 除文字外，還會附 `url_citation` 註記和字元範圍。只取 `part.text` 再用 `textContent` 顯示，會丟掉可直接連到原文的來源標註。
- **做法：** Worker 回傳文字、來源 URL／標題及引用範圍，將文字切成一般文字與來源片段；前端只用 DOM text node 和 `<a>` 建構，不插入模型產生的 HTML，並限制連結為 HTTPS、加上 `noopener noreferrer`。
- **驗證：** Node.js 測試涵蓋多個文字區塊的位移、中文引用範圍、安全連結、無效 URL 和重疊範圍。
- **適用範圍：** 適用於 Responses API 輸出 web search 註記的網頁前端。若 API 改動註記 schema，更新抽取函式與測試；實際來源內容和引用品質仍需在有 API credentials 後做端到端驗證。

## Worker 的上游整合測試

- **觀察：** 純函式測試能驗證輸入處理與引用格式，但無法發現 Worker 路由、CORS、限流和外部 API 呼叫順序整合錯誤。正式上游 credentials 尚未設定時，也不能做真實 API 請求。
- **做法：** 以 Node.js 內建 `node:test` 匯入 Worker handler，注入假 Rate Limiting binding，並暫時 mock `fetch` 回傳 Yahoo chart 與 Responses API payload；確認正常回覆包含行情與 citation segments，限流及不允許的來源在上游前被擋下。
- **驗證：** 測試不需要 Cloudflare 或 OpenAI secrets，且保證還原原本的 `globalThis.fetch`，避免測試互相污染。
- **適用範圍：** 適合快速驗證 Worker 控制流程與 API schema 假資料；不能取代首次 Cloudflare 部署、實際 Responses API 輸出 schema 或 Yahoo 資料品質的線上驗證。

## GitHub Pages artifact 查找異常

- **觀察：** 2026-11-27 的 Pages run 已成功上傳 `github-pages` artifact，但緊接的 `deploy-pages@v4` 回報同一 run 找不到 artifact；workflow artifact API 隨後能列出該 artifact。新的 `6f471d2` run 成功發布，證實是暫時查找問題，workflow 路徑無須修改。這與 deploy-pages 專案回報的間歇性 artifact 查找問題相符。
- **做法：** 先檢查 job steps 確認 upload-pages-artifact 成功，再查該 run 的 artifacts API。不要只因 deploy step 找不到 artifact 就改 output path；有權限時重新跑完整 workflow，避免在同一 run 重複上傳同名 artifact。
- **適用範圍：** 適用於 Pages workflow 出現「No artifacts named github-pages」且同 run 曾成功上傳 artifact 的情形。新 run 成功後再確認恢復，必要時參考 [actions/deploy-pages 已知問題](https://github.com/actions/deploy-pages/issues/451)。

## 聊天隱私揭露與清除控制

- **觀察：** 顯示「對話只保存在此瀏覽器工作階段」不夠精確：對話雖未寫入瀏覽器儲存空間，最近八則訊息仍會送到 Worker 和 OpenAI；偏好設定則會寫入 `localStorage`。
- **做法：** 在輸入區直接說明訊息傳輸與本機保存範圍，提供一鍵清除聊天畫面和記憶體歷史；保留獨立的 API 網址與偏好設定。請求進行中時暫停清除按鈕，避免回覆稍後又出現在剛清空的畫面。
- **驗證：** 以瀏覽器腳本語法檢查確認互動程式有效；Worker 測試確認只把最新八則對話送往上游。實際 UI 仍可在 Pages 成功發布後確認。
- **適用範圍：** 適合不保留聊天記錄的 MVP；清除按鈕只影響目前頁面，不會刪除 `localStorage` 偏好，也無法撤回已送到上游服務的訊息。
