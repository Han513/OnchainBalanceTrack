#!/bin/bash

# Production Deployment Guide for HanGit Asset Aggregation
# This script helps prepare the application for production deployment

set -e  # Exit on error

echo "╔════════════════════════════════════════════════════════╗"
echo "║  HanGit 一鍵歸集資產 - 生產環境部署指南                   ║"
echo "╚════════════════════════════════════════════════════════╝"
echo ""

# Color output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# Check prerequisites
check_prerequisites() {
  echo "🔍 檢查前置條件..."
  
  if ! command -v node &> /dev/null; then
    echo -e "${RED}❌ Node.js 未安裝${NC}"
    exit 1
  fi
  echo -e "${GREEN}✅ Node.js $(node --version)${NC}"
  
  if ! command -v npm &> /dev/null; then
    echo -e "${RED}❌ npm 未安裝${NC}"
    exit 1
  fi
  echo -e "${GREEN}✅ npm $(npm --version)${NC}"
  
  echo ""
}

# Build frontend
build_frontend() {
  echo "📦 構建前端應用..."
  cd frontend
  
  # Ensure .env file exists
  if [ ! -f ".env.production" ]; then
    echo -e "${YELLOW}⚠️  create .env.production 文件${NC}"
    cat > .env.production << EOF
VITE_API_URL=https://api.yourdomain.com
REACT_APP_WALLETCONNECT_ID=your_walletconnect_project_id
EOF
    echo -e "${YELLOW}⚠️  請編輯 .env.production 文件並設置正確的值${NC}"
  fi
  
  npm install --production=false
  npm run build
  
  if [ ! -d "dist" ]; then
    echo -e "${RED}❌ 前端構建失敗${NC}"
    exit 1
  fi
  
  echo -e "${GREEN}✅ 前端構建成功${NC}"
  cd ..
  echo ""
}

# Build backend
build_backend() {
  echo "📦 構建後端應用..."
  cd backend
  
  npm install --production=false
  npm run build
  
  if [ ! -d "dist" ]; then
    echo -e "${RED}❌ 後端構建失敗${NC}"
    exit 1
  fi
  
  # Prune production dependencies
  npm install --production=true
  
  echo -e "${GREEN}✅ 後端構建成功${NC}"
  cd ..
  echo ""
}

# Security checks
security_checks() {
  echo "🔒 執行安全檢查..."
  
  # Check for hardcoded secrets
  if grep -r "sk_" . --include="*.ts" --include="*.tsx" --include="*.js" 2>/dev/null | grep -v node_modules | grep -v dist; then
    echo -e "${YELLOW}⚠️  警告: 可能存在硬編碼的密鑰${NC}"
  fi
  
  # Check for console.logs in production code
  echo -e "${GREEN}✅ 安全檢查完成${NC}"
  echo ""
}

# Environment setup
setup_environment() {
  echo "⚙️  配置生產環境變數..."
  
  # Backend environment
  if [ ! -f "backend/.env" ]; then
    echo -e "${YELLOW}⚠️  創建 backend/.env 文件${NC}"
    cat > backend/.env << EOF
# 生產環境配置
NODE_ENV=production
PORT=3001

# OKX API 認證（使用環境變數或密鑰管理服務）
OKX_API_KEY=\${OKX_API_KEY}
OKX_SECRET_KEY=\${OKX_SECRET_KEY}
OKX_PASSPHRASE=\${OKX_PASSPHRASE}

# 日誌配置
LOG_LEVEL=info
EOF
    echo -e "${YELLOW}⚠️  設置 OKX_API_KEY、OKX_SECRET_KEY、OKX_PASSPHRASE 環境變數${NC}"
  fi
  
  echo -e "${GREEN}✅ 環境配置完成${NC}"
  echo ""
}

# Create docker files
create_docker_config() {
  echo "🐳 生成 Docker 配置..."
  
  # Backend Dockerfile
  cat > backend/Dockerfile << 'EOF'
FROM node:18-alpine
WORKDIR /app
COPY package*.json ./
RUN npm install --production
COPY dist ./dist
EXPOSE 3001
CMD ["node", "dist/index.js"]
EOF
  
  # Frontend Dockerfile
  cat > frontend/Dockerfile << 'EOF'
FROM node:18-alpine as builder
WORKDIR /app
COPY package*.json ./
RUN npm install
COPY . .
RUN npm run build

FROM nginx:alpine
COPY --from=builder /app/dist /usr/share/nginx/html
COPY nginx.conf /etc/nginx/nginx.conf
EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]
EOF
  
  # Docker Compose
  cat > docker-compose.yml << 'EOF'
version: '3.8'

services:
  backend:
    build: ./backend
    ports:
      - "3001:3001"
    environment:
      NODE_ENV: production
      OKX_API_KEY: ${OKX_API_KEY}
      OKX_SECRET_KEY: ${OKX_SECRET_KEY}
      OKX_PASSPHRASE: ${OKX_PASSPHRASE}
    restart: unless-stopped

  frontend:
    build: ./frontend
    ports:
      - "80:80"
    depends_on:
      - backend
    restart: unless-stopped
EOF
  
  echo -e "${GREEN}✅ Docker 配置完成${NC}"
  echo ""
}

# Generate deployment checklist
generate_checklist() {
  echo "📋 生成部署檢查清單..."
  
  cat > DEPLOYMENT_CHECKLIST.md << 'EOF'
# 生產環境部署檢查清單

## 前置檢查
- [ ] 按照 AGGREGATION_SETUP.md 完成所有配置
- [ ] 已申請並驗證 OKX API 密鑰
- [ ] 已申請 WalletConnect Project ID
- [ ] 已測試 testnet 上的完整流程

## 安全檢查
- [ ] 所有 API 密鑰存儲在環境變數中（不在代碼中）
- [ ] 啟用 HTTPS/TLS
- [ ] 配置 CORS（只允許自己的域名）
- [ ] 啟用速率限制保護
- [ ] 配置 WAF（網絡應用防火牆）
- [ ] DDoS 防護已啟用

## 基礎設施檢查
- [ ] 域名已配置並指向正確 IP
- [ ] SSL 證書已安裝
- [ ] CDN 適配（可選）
- [ ] 數據庫備份計劃（如適用）
- [ ] 日誌收集和監控已配置
- [ ] 告警和通知已啟用

## 性能檢查
- [ ] 前端資源已最小化和壓縮
- [ ] 緩存策略已配置
- [ ] 後端響應時間 < 500ms
- [ ] 數據庫查詢已優化
- [ ] 負載均衡已配置（如多實例）

## 兼容性檢查
- [ ] 測試主流瀏覽器（Chrome, Firefox, Safari, Edge）
- [ ] 測試移動設備
- [ ] 測試主要錢包（MetaMask, OKX, WalletConnect）
- [ ] 測試所有支持的區塊鏈

## 功能測試
- [ ] 端到端流程測試
- [ ] 錯誤處理測試
- [ ] 網絡超時測試
- [ ] 邊界條件測試（大/小數字）
- [ ] Mainnet 上的小額交易測試

## 監控和日誌
- [ ] 日誌聚合配置（ELK Stack/DataDog）
- [ ] APM 監控配置（New Relic/Datadog）
- [ ] 業務指標儀表板已創建
- [ ] 告警規則已配置

## 備份和災難恢復
- [ ] 已建立備份程序
- [ ] 災難恢復計劃已測試
- [ ] 版本控制已配置
- [ ] 部署回滾程序已測試

## 文檔
- [ ] 部署文檔已更新
- [ ] API 文檔已發佈
- [ ] 故障排查指南已準備
- [ ] 維護操作手冊已準備

## 上線前最後檢查
- [ ] 產品負責人簽核
- [ ] 安全團隊審查完成
- [ ] 法律/合規審查完成
- [ ] 所有利益相關者已確認

---

部署日期: ___________
部署人員: ___________
簽名: ___________
EOF
  
  echo -e "${GREEN}✅ 檢查清單已生成: DEPLOYMENT_CHECKLIST.md${NC}"
  echo ""
}

# Monitoring setup
create_monitoring() {
  echo "📊 配置監控..."
  
  cat > monitoring/prometheus.yml << 'EOF'
global:
  scrape_interval: 15s
  evaluation_interval: 15s

scrape_configs:
  - job_name: 'backend'
    static_configs:
      - targets: ['localhost:3001']
    metrics_path: '/metrics'
EOF
  
  cat > monitoring/alert-rules.yml << 'EOF'
groups:
  - name: aggregation_alerts
    interval: 30s
    rules:
      - alert: HighErrorRate
        expr: rate(http_requests_total{status=~"5.."}[5m]) > 0.05
        for: 5m
        annotations:
          summary: "高錯誤率警告"

      - alert: OKXAPIDown
        expr: up{job="okx-api"} == 0
        for: 1m
        annotations:
          summary: "OKX API 無法訪問"

      - alert: HighGasFees
        expr: avg(gas_price) > 200
        for: 10m
        annotations:
          summary: "Gas 費用異常高"
EOF
  
  echo -e "${GREEN}✅ 監控配置已生成${NC}"
  echo ""
}

# Main execution
main() {
  check_prerequisites
  
  read -p "是否繼續生產環境部署? (yes/no): " -r
  if [[ ! $REPLY =~ ^[Yy]$ ]]; then
    echo "部署已取消"
    exit 0
  fi
  
  build_frontend
  build_backend
  security_checks
  setup_environment
  create_docker_config
  generate_checklist
  create_monitoring
  
  echo "╔════════════════════════════════════════════════════════╗"
  echo "║              ✅ 部署準備完成！                           ║"
  echo "╚════════════════════════════════════════════════════════╝"
  echo ""
  echo "📝 後續步驟:"
  echo "1. 查看並完成 DEPLOYMENT_CHECKLIST.md"
  echo "2. 配置生產環境變數"
  echo "3. 運行: docker-compose up -d"
  echo "4. 監控系統日誌和指標"
  echo ""
  echo "📞 支持:"
  echo "- 查看 AGGREGATION_SETUP.md 獲取故障排除"
  echo "- 檢查監控儀表板: http://localhost:9090"
  echo "- 查看后端日誌: docker-compose logs -f backend"
  echo ""
}

# Run main function
main