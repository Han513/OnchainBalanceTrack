# 一鍵歸集資產功能 - 設置指南

## 概述
此功能允許用戶一鍵將多個區塊鏈上的所有資產歸集到目的鏈的單一代幣（例如：將所有資產轉換為 Arbitrum 上的 ETH）。

## 快速開始

### 前置要求
- Node.js 18+
- OKX API 密鑰 (申請地址: https://web3.okx.com/zh-hans)
- WalletConnect 項目 ID (申請地址: https://cloud.walletconnect.com/)

### 環境配置

#### 1. 後端配置 (.env)
```bash
cd backend
cp .env.example .env
```

編輯 `.env` 文件：
```
PORT=3001
OKX_API_KEY=your_api_key_here
OKX_SECRET_KEY=your_secret_key_here
OKX_PASSPHRASE=your_passphrase_here
```

#### 2. 前端配置
編輯 `frontend/src/providers.tsx`：
```typescript
const projectId = 'your-walletconnect-project-id' // 從 https://cloud.walletconnect.com/ 獲取
```

### 啟動應用

```bash
# 終端 1: 啟動後端
cd backend
npm run dev

# 終端 2: 啟動前端
cd frontend
npm run dev
```

訪問 `http://localhost:5173/`

## 功能說明

### 1. 錢包連接
支持以下錢包提供者：
- MetaMask
- OKX Wallet
- WalletConnect (通用連接)
- Coinbase Wallet

### 2. 歸集流程

#### Step 1: 選擇目標
- 選擇目標區塊鏈 (Arbitrum, Ethereum, BSC, Polygon)
- 選擇目標代幣 (ETH, USDC, USDT)

#### Step 2: 檢查資產
系統會自動獲取您錢包中的所有資產：
- 所有支持區塊鏈上的代幣
- DeFi 協議中的頭寸（開發中）
- LP 代幣（開發中）

#### Step 3: 獲取報價
- 點擊"獲取報價"按鈕
- 系統調用 OKX DEX 聚合器 API
- 計算最佳交換路徑
- 顯示預期輸出和 Gas 費用

#### Step 4: 執行歸集
- 點擊"執行歸集"
- 確認錢包中的每筆交易
- 系統自動執行一系列交換
- 實時顯示進度動畫

### 3. 安全特性

#### 私鑰保護
✅ 使用錢包提供者進行簽名，應用程序**不管理任何私鑰**

#### 反機器人檢測
✅ 交易間隔隨機化（200-800ms）
✅ Gas 價格微調（±5% 變動）
✅ 類似人類的交易模式

#### 合約驗證
✅ 黑名單檢查
✅ 地址格式驗證
✅ 惡意合約檢測

#### MEV 保護
✅ OKX API 調用時啟用 MEV 保護
✅ 防止三明治攻擊

## API 端點

### 獲取報價
```bash
POST /api/aggregation/quote
Content-Type: application/json

{
  "assets": [
    {
      "symbol": "USDC",
      "balance": "100",
      "usdValue": 100,
      "chain": "Ethereum",
      "address": "0x..."
    }
  ],
  "targetChain": "42161",
  "targetToken": "ETH"
}
```

響應：
```json
{
  "quotes": [
    {
      "fromToken": "USDC",
      "toToken": "ETH",
      "amount": "100",
      "expectedOutput": "0.05",
      "gasFee": "0.001",
      "estimatedTime": "30秒"
    }
  ],
  "totalExpected": 1.5,
  "totalGas": 0.02
}
```

### 模擬交易
```bash
POST /api/transaction/simulate
Content-Type: application/json

{
  "signedTx": "0x...",
  "chainIndex": "42161",
  "fromAddress": "0x...",
  "toAddress": "0x..."
}
```

### 廣播交易
```bash
POST /api/transaction/broadcast
Content-Type: application/json

{
  "signedTx": "0x...",
  "chainIndex": "42161",
  "address": "0x..."
}
```

## 支持的區塊鏈

| 區塊鏈 | 簡稱 | Chain ID |
|--------|------|----------|
| Ethereum | ETH | 1 |
| BSC | BNB | 56 |
| Polygon | MATIC | 137 |
| Optimism | OP | 10 |
| Arbitrum | ARB | 42161 |
| Base | BASE | 8453 |

## 故障排除

### "Wallet not connected" 錯誤
- 確保已點擊"Connect Wallet"按鈕
- 檢查錢包是否在正確的網絡上

### "Failed to get quotes" 錯誤
- 驗證 OKX API 密鑰是否正確
- 檢查網絡連接
- 確保 OKX API 服務正常運行

### Gas 費用估計不准
- Gas 費用基於當前網絡狀況
- 執行時實際 Gas 費用可能不同
- 使用 Etherscan 或區塊瀏覽器驗證

### 交易被拒絕
- 檢查錢包餘額
- 驗證代幣批准狀態
- 確定目標合約地址正確

## 開發指南

### 添加新的目標區塊鏈

編輯 `frontend/src/components/AggregationPage.tsx`：
```typescript
const TARGET_CHAINS = [
  { id: '42161', name: 'Arbitrum', symbol: 'ARB' },
  // 添加新鏈...
  { id: '999', name: 'NewChain', symbol: 'NEW' },
];
```

編輯 `backend/src/services/aggregation/aggregationService.ts`：
```typescript
const CHAIN_NAME_TO_INDEX: Record<string, string> = {
  // ...
  'NewChain': '999',
};
```

### 添加新的目標代幣

編輯 `frontend/src/components/AggregationPage.tsx` 中的 select 選項：
```typescript
<option value="NEW_TOKEN">NEW_TOKEN</option>
```

編輯 `backend/src/services/aggregation/aggregationService.ts` 中的代幣地址映射。

### 自定義安全檢查

編輯 `backend/src/services/aggregation/security.ts`：
```typescript
static validateContract(contractAddress: string): boolean {
  // 添加自定義驗證邏輯
}
```

## 性能優化

### 批量查詢優化
系統自動批量處理資產報價，減少 API 調用次數。

### Gas 優化
OKX 聚合器自動計算最優 Gas 價格。

### 連接池
後端使用連接復用提高 API 響應速度。

## 監控與日誌

後端自動記錄所有操作：
```bash
# 查看實時日誌
npm run dev  # 開發服務器顯示詳細日誌
```

## 生產環境部署

### 前端部署
```bash
cd frontend
npm run build
# 部署 dist/ 目錄到 CDN 或靜態主機
```

### 後端部署
```bash
cd backend
npm run build
npm start
```

### 環境變數
在生產環境中設置以下變數：
- `NODE_ENV=production`
- `OKX_API_KEY` (使用密鑰管理服務)
- `OKX_SECRET_KEY` (使用密鑰管理服務)
- `OKX_PASSPHRASE` (使用密鑰管理服務)
- `REACT_APP_WALLETCONNECT_ID`

## 法律與免責聲明

此功能涉及真實金融交易。使用者應：
- 了解交易風險
- 在測試網上進行測試
- 僅在確認後才在主網上使用
- 檢查當地監管要求

## 支持與聯絡

遇到問題？
1. 檢查 [故障排除](#故障排除) 部分
2. 查看 OKX API 文檔: https://web3.okx.com/zh-hans/onchainos/dev-docs
3. 提交 GitHub Issue

## 更新日誌

### v1.0.0 (2026-03-09)
- ✅ 基礎錢包連接
- ✅ OKX DEX 聚合器集成
- ✅ 交易模擬和廣播
- ✅ 反機器人措施
- ✅ MEV 保護
- 🚧 DeFi 協議集成（進行中）
- 🚧 高級路由優化（計畫中）