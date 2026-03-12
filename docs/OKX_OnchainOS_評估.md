# OKX OnchainOS 說明與資產快照系統接入評估

## 什麼是 OKX OnchainOS？

**OnchainOS** 是 OKX Wallet 推出的**鏈上開發平台**，面向開發者與 AI Agent，提供統一的鏈上能力接口。

- **官方介紹**：[什麼是 OnchainOS](https://web3.okx.com/zh-hans/onchainos/dev-docs/home/what-is-onchainos)
- **三種接入方式**：**Open API**（RESTful）、**MCP Server**、**AI Skills**（自然語言）
- **核心能力**：
  - **錢包**：查詢錢包餘額、廣播交易、交易記錄
  - **交易**：智能路由、500+ DEX 流動性聚合
  - **行情**：代幣、交易、轉賬、賬戶等市場與鏈上數據
  - **支付**：基於 x402 協議，適合 AI Agent 按需付費
  - **DApp 連接錢包**：一鍵「連接 OKX Wallet」

**特點**：覆蓋 **130+ 公鏈**、企業級風控、為 AI Agent 設計（MCP / Skills），價格與流動性由 OKX 維護，數據一致且穩定。

---

## 與我們資產快照系統的對應關係

| 我們現有方案 | OKX OnchainOS 對應 |
|-------------|---------------------|
| 多鏈餘額（RPC / Alchemy） | **Check Balance API**：`all-token-balances-by-address` 一次查詢多鏈所有代幣餘額 |
| 總價值（Binance + CoinGecko） | 同一接口返回 **tokenPrice**（USD 單價），無需單獨價格 API |
| 總資產 USDT | **Get Total Value**：`total-value-by-address` 直接返回該地址總資產（USD） |
| 協議/質押代幣 | OKX 端已索引協議與 DeFi 資產，可選 `assetType` 查「僅代幣」或「含 DeFi」 |

因此，**我們的資產快照系統完全可以接入 OKX OnchainOS**，且能簡化架構並提升報價穩定性。

---

## 接入後能帶來什麼？

### 1. 報價更穩定

- **現狀**：我們用 Binance 現貨 + CoinGecko 依合約查價，存在多數據源、限頻、部分代幣無價等問題。
- **接入 OKX 後**：餘額接口直接帶 **tokenPrice**，由 OKX 統一維護 DEX/現貨價格，單一數據源、延遲與一致性更好，**獲取幣價可以更穩定**。

### 2. 一接口拿「餘額 + 價格」

- **現狀**：先查餘額（RPC / Alchemy），再查價格（Binance / CoinGecko），邏輯與錯誤處理都更複雜。
- **接入 OKX 後**：一次 `all-token-balances-by-address` 得到多鏈所有代幣的 **balance + tokenPrice**，後端只需做格式轉換與匯總。

### 3. 鏈與代幣覆蓋更全

- OnchainOS 支持 **130+ 鏈**，我們目前僅十幾條；OKX 側已做代幣與風險過濾（如 `excludeRiskToken`），有利於生產環境。

### 4. 可選「總價值」一鍵返回

- `total-value-by-address` 可直接作為「總資產 USDT」的數據源，與我們現有的 `totalUsd` 對齊，減少自算誤差。

---

## 技術要點（如何接入）

- **認證**：OKX 使用 API Key + Secret + Passphrase，請求需簽名（`OK-ACCESS-SIGN` = HMAC-SHA256(timestamp + method + requestPath + body, secret) 再 Base64）。  
  文檔：[Authentication](https://web3.okx.com/onchain-os/dev-docs/home/api-access-and-usage)。

- **餘額 + 單價**：  
  `GET https://web3.okx.com/api/v6/dex/balance/all-token-balances-by-address?address=0x...&chains=1,56,137,...`  
  返回結構中含 `chainIndex`、`tokenContractAddress`、`symbol`、`balance`、**tokenPrice**（USD）、`isRiskToken` 等，可直接映射為我們前端的「按鏈 + 按代幣」展示。

- **總價值**：  
  `GET https://web3.okx.com/api/v6/dex/balance/total-value-by-address?address=0x...&chains=1,56,...&assetType=0`  
  返回 `totalValue`（USD），可對應我們的 `totalUsd`。

- **鏈標識**：OnchainOS 使用 `chainIndex`（如 "1"=Ethereum），需在我們後端做一層 **chainId ↔ chainIndex** 的映射，以與現有鏈列表一致。

---

## 建議做法

1. **新增 OKX OnchainOS 適配層**  
   - 在後端增加「OKX 聚合器」：當配置了 `OKX_API_KEY`、`OKX_SECRET_KEY`、`OKX_PASSPHRASE` 時，可選用 OKX 的 Balance API（及可選的 Total Value）作為數據源。  
   - 將 OKX 返回的 `tokenAssets` 轉為我們現有的 `BalanceResult`（按鏈分組、含 `usdValue`、`totalUsd`），前端無需改動。

2. **與現有方案並存**  
   - 保留現有 RPC/Alchemy + Binance/CoinGecko 邏輯；透過環境變數或配置在「當前數據源」與「OKX OnchainOS」之間切換，方便對比與回退。

3. **Key 管理**  
   - 在 `.env` 中配置 `OKX_API_KEY`、`OKX_SECRET_KEY`、`OKX_PASSPHRASE`，並將 `.env` 加入 `.gitignore`，不在日誌或前端暴露。

按上述方式接入後，**我們的資產快照系統即可在「不改變前端、不改變對外接口」的前提下，使用 OKX OnchainOS 的餘額與報價，使獲取幣價更穩定、覆蓋更廣。**
