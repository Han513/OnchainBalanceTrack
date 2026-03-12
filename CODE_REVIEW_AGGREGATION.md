# Code Review：一鍵歸集資產

## 一、鏈上資產歸集與跨鏈操作

### 1.1 報價層（Quote）— 已實現跨鏈

- **位置**：`backend/src/services/aggregation/aggregationService.ts`
- **邏輯**：
  - 使用 OKX DEX API `/api/v6/dex/pre-transaction/swap` 做 **fromChain → toChain** 的 swap 報價。
  - `CHAIN_NAME_TO_INDEX` 支援 Ethereum、BSC、Arbitrum、Polygon、Optimism、Base。
  - 過濾：排除目標代幣、小額（≤0.001）、不安全合約；**原生代幣會先扣掉各鏈 gas 預留再算可歸集金額**。
- **結論**：報價側已實現「多鏈資產 → 單一目標鏈/目標代幣」的跨鏈報價。

### 1.2 執行層（Build-Transaction）— 目前為占位

- **位置**：`backend/src/routes/aggregation.ts` → `POST /api/aggregation/build-transaction`
- **現狀**：回傳一筆 **0 金額自轉**（`to = userAddress`, `value = '0'`, `data = '0x'`），用於走通「簽名 → 上鏈」流程。
- **缺口**：
  - 未根據 `quotes` 生成真實的 swap/跨鏈交易。
  - 未按「每條鏈一筆/多筆」組裝交易，也未接 OKX 的「構建交易」API（若 OKX 提供）。
- **建議**：接 OKX 或其它 DEX 的「構建交易」接口，用 `quotes` 產出真實的 `to/data/value/gasLimit`，並按鏈組多筆交易；前端再依鏈切換並逐筆簽名發送。

---

## 二、防女巫與防機器人

### 2.1 前端

- **閱讀延遲**：報價取得後 2～5.5 秒隨機延遲才顯示執行區（`humanLikeDelay.ts`）。
- **確認勾選**：必須勾選「我已確認歸集內容與目標鏈」才能點「執行歸集」。
- **步驟延遲**：點擊後 0.4～1.2 秒再發 build-transaction；拿到交易後 0.6～1.8 秒再觸發簽名。
- **步驟提示**：依序顯示「正在準備…」「正在準備交易…」「請在錢包中切換…」「請在錢包中確認簽名」「等待區塊確認…」。
- **結論**：操作節奏與流程已有人性化設計，有助降低被判定為腳本/女巫的風險。

### 2.2 後端

- **aggregationService**：每次報價迴圈內 `AggregationSecurity.addHumanDelay(200, 800)`。
- **build-transaction**：回傳前 `addHumanDelay(300, 1200)`。
- **security.ts**：`isSafeContract`、`randomizeGasPrice`、`validateWalletSecurity` 存在；`isHumanLikeTransaction` 尚未與實際風控串接。
- **結論**：已有基礎延遲與安全檢查；可再依需要加強頻率/風控規則。

---

## 三、不將餘額歸零、預留 Gas（已實現）

### 3.1 設計

- **需求**：每條鏈需保留部分原生代幣作為 gas，不能全部歸集導致餘額歸零。
- **實現**：`backend/src/services/aggregation/aggregationService.ts`

### 3.2 常數

- **MIN_NATIVE_RESERVE_PER_CHAIN**（每條鏈預留原生代幣，小數單位）：
  - Ethereum: `0.001`
  - Arbitrum: `0.0003`
  - BSC: `0.0002`
  - Polygon: `0.0002`
  - Optimism: `0.0003`
  - Base: `0.0002`
- **CHAIN_NATIVE_SYMBOL**：鏈名 → 該鏈 gas 代幣 symbol（ETH/BNB/MATIC），用於判斷是否為「原生代幣」。

### 3.3 邏輯

- **getSwapAmount(asset)**：
  - 若為該鏈**原生代幣**：可歸集額 = `balance - MIN_NATIVE_RESERVE_PER_CHAIN[chain]`；若扣完 ≤ 0.001 則不參與歸集（回傳 `null`）。
  - 若為 **ERC20**：不扣預留，可歸集額 = 全額（該鏈 gas 由用戶該鏈上原生代幣支付）。
- 報價時一律使用 **getSwapAmount** 得到的金額呼叫 OKX 或 mock 計算；回傳的 `quotes` 中 `amount` 為扣減後的可歸集額。
- 回傳結果增加 **gasReserveNote**，前端在歸集預覽區顯示，說明各鏈已預留 gas。

### 3.4 結論

- 原生代幣不會被全部歸集，每條鏈依常數預留 gas。
- 可依實際 gas 價格調整 `MIN_NATIVE_RESERVE_PER_CHAIN`。

---

## 四、檔案清單與職責

| 檔案 | 職責 |
|------|------|
| `backend/src/services/aggregation/aggregationService.ts` | 跨鏈報價、gas 預留、OKX 報價/fallback |
| `backend/src/services/aggregation/security.ts` | 延遲、合約安全、gas 隨機化 |
| `backend/src/routes/aggregation.ts` | quote / build-transaction 路由 |
| `frontend/src/components/AggregationPage.tsx` | 歸集頁、確認勾選、步驟提示、顯示 gasReserveNote |
| `frontend/src/utils/humanLikeDelay.ts` | 人性化延遲常數 |
| `frontend/src/hooks/useAggregationTransaction.ts` | 簽名與等待上鏈 |

---

## 五、總結

| 項目 | 狀態 | 說明 |
|------|------|------|
| 鏈上資產歸集 / 跨鏈（報價） | ✅ | 多鏈→目標鏈報價已實現，含 gas 預留 |
| 鏈上資產歸集 / 跨鏈（執行） | ⚠️ | 目前為占位 tx，需接真實 build-tx API 並按鏈發送 |
| 防女巫 / 防機器人 | ✅ | 前端延遲、確認、步驟提示；後端隨機延遲 |
| 不歸零、預留 Gas | ✅ | 每條鏈預留常數 + getSwapAmount，報價與說明已接上 |

**建議後續**：  
1）接 OKX（或其它）「構建交易」API，用 `quotes` 產出真實 swap 交易並按鏈組裝。  
2）依各鏈實際 gas 價格定期檢視並更新 `MIN_NATIVE_RESERVE_PER_CHAIN`。
