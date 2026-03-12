# HanGit Onchain Balance Tracker - 更新說明

## 🎉 新功能發布：一鍵歸集資產

原有的「鏈上資產整合網站」已擴展為完整的資產管理和交易平台。

### ✨ 最新功能

#### 一鍵歸集資產（One-Click Asset Aggregation）
將所有區塊鏈上的資產一鍵轉換為目標鏈的原生代幣。

**使用場景：**
- 整合多鏈資產到單一鏈
- 轉換資產為稩定幣或原生代幣
- DeFi 協議退出和資者歸集

**技術亮點：**
- ✅ 零私鑰管理（錢包簽名）
- ✅ OKX DEX 聚合器最優路由
- ✅ MEV保護和反機器人檢測
- ✅ 跨鏈自動橋接
- ✅ 專業級 UI 和交易動畫

### 📚 完整文檔

| 文檔 | 用途 |
|------|------|
| [AGGREGATION_SETUP.md](AGGREGATION_SETUP.md) | **開始這裡** - 完整設置和使用指南 |
| [IMPLEMENTATION_SUMMARY.md](IMPLEMENTATION_SUMMARY.md) | 功能概覽和架構圖 |
| [AGGREGATION_IMPLEMENTATION.md](AGGREGATION_IMPLEMENTATION.md) | 技術細節和 API 文檔 |
| [TESTING_GUIDE.md](TESTING_GUIDE.md) | 測試用例和故障排除 |
| [deploy-production.sh](deploy-production.sh) | 生產環境部署 |

### 🚀 快速開始

```bash
# 自動化設置（推薦）
bash setup-aggregation.sh

# 或手動設置
cd backend
echo "OKX_API_KEY=your_key" > .env
# ... 設置其他密鑰
npm run dev

cd frontend
# 編輯 src/providers.tsx，設置 WalletConnect ID
npm run dev

# 訪問 http://localhost:5173/
```

詳見 [AGGREGATION_SETUP.md](AGGREGATION_SETUP.md)

### 🔄 向後兼容

✅ 所有原有功能保留
✅ 新增功能通過頁面標籤頁獲取
✅ 無需修改現有配置

### 📖 原有功能說明

查看原始 README 內容，詳見下文或 [docs](docs/) 目錄。

---

# 鏈上資產整合網站 (On-Chain Balance Track) - 原始文檔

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

### 2. 前端

```bash
cd frontend
npm install
npm run dev
```

訪問 http://localhost:5173

## 環境變數

```
OKX_API_KEY=xxxx
OKX_SECRET_KEY=xxxx
OKX_PASSPHRASE=xxxx
```

取得方式：[OKX Web3 API](https://web3.okx.com/zh-hans)

## 支持的鏈

- Ethereum (1)
- BSC (56)
- Polygon (137)
- Arbitrum (42161)
- Optimism (10)
- Base (8453)
- 等其他 OKX 支援的鏈

## 功能特點

### 資產查詢
- 支持批量查詢（逗號或換行分隔）
- 最多查詢 100 個地址
- 自動排序和過濾

### 數據顯示
- 按鏈分類展示
- 包含 DeFi 協議頭寸
- 實時幣價更新

## 故障排除

### 常見錯誤

**「API 503」**
- 檢查 .env 中的 OKX 密鑰是否正確

**「無法獲取資產」**
- 確認輸入地址的格式（0x...）
- 檢查網絡連接

**「頁面空白」**
- 清除瀏覽器快取
- 檢查控制台錯誤信息

## 貢獻

歡迎提交 Issue 和 Pull Request！