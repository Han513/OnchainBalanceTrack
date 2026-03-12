# 鏈上資產整合網站 (On-Chain Balance Track)

輸入 **EVM 錢包地址**（0x...）後，透過 **OKX API** 自動抓取多鏈資產與餘額，並以 USDT 顯示總價值。

## 功能

- **單一輸入框**：輸入 EVM 地址（0x 開頭 40 字元 hex）
- **僅用 OKX**：資產與幣價皆由 OKX 取得，無其他 RPC 或價格源
  - 資產：OKX v5 `all-token-balances-by-address`，自動取得該地址**所有代幣**（含協議/質押/長尾）
  - 幣價：OKX 回傳內含每筆代幣 `tokenPrice`，直接換算 USDT
- **多鏈**：Ethereum、BSC、Polygon、Arbitrum、Optimism、Base、Avalanche、Linea、zkSync Era、Scroll、Mantle、Fantom、Blast、Cronos 等（以 OKX 支援為準）
- **快取**：同一地址 60 秒內回傳快取
- **美觀 UI**：深色主題、卡片式佈局、僅顯示有價值的鏈

## 技術架構

- **前端**：React + Vite + TypeScript + Tailwind CSS
- **後端**：Node.js + Express + TypeScript，**僅呼叫 OKX Web3 API**（簽名認證）
- **必備**：`.env` 設定 `OKX_API_KEY`、`OKX_SECRET_KEY`、`OKX_PASSPHRASE`，否則 API 回傳 503

## 快速開始

### 1. 後端

```bash
cd backend
cp ../.env.example .env
# 編輯 .env，填入 OKX_API_KEY、OKX_SECRET_KEY、OKX_PASSPHRASE（必填）
npm install
npm run dev
```

後端預設跑在 `http://localhost:3001`。未設定 OKX 時，`GET/POST /api/balance` 會回傳 503。

### 2. 前端

```bash
cd frontend
npm install
npm run dev
```

前端預設 `http://localhost:5173`，透過 Vite proxy 將 `/api` 轉發到後端。

### 3. 生產建置

```bash
cd backend && npm run build && npm start
cd frontend && npm run build
```

## 目錄結構

```
HanGit_OnchainBalanceTrack/
├── frontend/          # React 前端
├── backend/
│   └── src/
│       ├── routes/        # /api/balance
│       ├── services/
│       │   ├── aggregator/  # 僅 okxAggregator
│       │   └── okx/         # 簽名、v5 餘額 API
│       ├── cache.js
│       ├── types.js
│       └── utils/address.js
├── .env.example
└── README.md
```

## API

- `GET /api/balance?address=0x...` 或 `POST /api/balance` body `{ "address": "0x..." }`
- 回傳：`{ address, totalUsd, chains: [ { chainId, name, nativeBalance, nativeSymbol, tokens: [...], usdValue } ] }`
- 僅支援 EVM 地址；Solana 或其他格式回傳 400。
- 未設定 OKX 時回傳 503。

## 注意事項

- OKX API Key 請在 [OKX Wallet 開發者中心](https://web3.okx.com/zh-hans) 申請，並妥善保管，勿提交至版本庫。
- `.env` 已列入 `.gitignore`，勿刪除以免洩漏金鑰。
