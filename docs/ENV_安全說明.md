# .env 環境變數安全說明

## 絕對不可外流的內容

`.env` 內可能包含以下機密，**一旦外流可能導致資金或帳號風險**：

| 變數 | 用途 | 外流風險 |
|------|------|----------|
| **OKX_API_KEY** | OKX OnchainOS 識別 | 他人可冒充你的應用呼叫 API，可能產生費用或觸發風控 |
| **OKX_SECRET_KEY** | OKX 請求簽名 | 與 API Key 一起可完整代表你的 API 身份，**最高機密** |
| **OKX_PASSPHRASE** | OKX 簽名用密碼 | 同上，**最高機密** |
| **ALCHEMY_API_KEY** | Alchemy 代幣餘額 | 他人可消耗你的 API 額度或觸發限流 |

## 已採取的防外流措施

1. **`.gitignore`**  
   - 已將 `.env`、`.env.local`、`*.env` 等列入忽略（僅保留 `.env.example` 範本）。  
   - 提交到 Git 時 **不會** 包含真實 `.env` 檔案。

2. **程式碼**  
   - 所有 Key 僅在**後端**透過 `process.env` 讀取。  
   - 前端不會打包、不會發送、不會顯示任何 `.env` 變數。

3. **文檔**  
   - README / 教學只引用 `.env.example`，不包含真實 Key。  
   - 請勿在 Issue、截圖、日誌、聊天中貼出 `.env` 內容或 Key。

## 你該做的安全檢查

- [ ] 確認 **.env 已加入 .gitignore**（本專案已設定，可用 `git status` 檢查是否仍被追蹤）。
- [ ] **從未** 將 `.env` 提交到 Git：若曾經提交過，Key 已寫入歷史，需在 OKX/Alchemy 後台**撤銷舊 Key 並重新建立**，再更新本地 `.env`。
- [ ] 本機：不要將 `.env` 放到雲端同步資料夾（如 Dropbox、iCloud 同步目錄）、不要用即時通或郵件傳送。
- [ ] 部署：使用主機/雲端的「環境變數」功能填入 Key，不要上傳 `.env` 檔案到伺服器目錄或程式庫。
- [ ] 若懷疑 Key 曾外流：請立即到 [OKX 開發者中心](https://web3.okx.com/zh-hans) 刪除該 API Key 並重新建立，再更新 `.env`。

## 驗證 .env 未被 Git 追蹤

在專案根目錄執行：

```bash
git status
```

若清單中**沒有**出現 `.env`，表示已被正確忽略。若**有**出現，請勿執行 `git add .env`，並確認 `.gitignore` 含有 `.env` 後再執行一次 `git status`。
