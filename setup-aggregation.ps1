# HanGit 一鍵歸集資產 - Windows PowerShell 設置腳本
# 在 Windows PowerShell 上運行: powershell -ExecutionPolicy Bypass -File setup-aggregation.ps1

param(
    [switch]$SkipInstall = $false
)

Write-Host "╔════════════════════════════════════════════════════════╗" -ForegroundColor Cyan
Write-Host "║  HanGit 一鍵歸集資產 - Windows PowerShell 設置        ║" -ForegroundColor Cyan
Write-Host "╚════════════════════════════════════════════════════════╝" -ForegroundColor Cyan
Write-Host ""

# 檢查前置條件
function Test-Prerequisites {
    Write-Host "🔍 檢查前置條件..." -ForegroundColor Yellow
    
    # 檢查 Node.js
    try {
        $nodeVersion = node --version
        Write-Host "✅ Node.js $nodeVersion" -ForegroundColor Green
    } catch {
        Write-Host "❌ Node.js 未安裝，請從 https://nodejs.org/ 安裝" -ForegroundColor Red
        exit 1
    }
    
    # 檢查 npm
    try {
        $npmVersion = npm --version
        Write-Host "✅ npm $npmVersion" -ForegroundColor Green
    } catch {
        Write-Host "❌ npm 未安裝" -ForegroundColor Red
        exit 1
    }
    
    Write-Host ""
}

# 安裝依賴
function Install-Dependencies {
    Write-Host "📦 安裝依賴..." -ForegroundColor Yellow
    
    # 後端依賴
    Write-Host "  📦 安裝後端依賴..." -ForegroundColor Cyan
    Set-Location backend
    npm install
    if ($LASTEXITCODE -ne 0) {
        Write-Host "❌ 後端依賴安裝失敗" -ForegroundColor Red
        exit 1
    }
    Write-Host "  ✅ 後端依賴安裝完成" -ForegroundColor Green
    Set-Location ..
    
    Write-Host ""
    
    # 前端依賴
    Write-Host "  📦 安裝前端依賴..." -ForegroundColor Cyan
    Set-Location frontend
    npm install
    if ($LASTEXITCODE -ne 0) {
        Write-Host "❌ 前端依賴安裝失敗" -ForegroundColor Red
        exit 1
    }
    Write-Host "  ✅ 前端依賴安裝完成" -ForegroundColor Green
    Set-Location ..
    
    Write-Host ""
}

# 配置環境
function Setup-Environment {
    Write-Host "⚙️  配置環境變數..." -ForegroundColor Yellow
    
    if (-not (Test-Path "backend\.env")) {
        Write-Host "  📝 創建 backend\.env 文件..." -ForegroundColor Cyan
        $envContent = @"
# OKX API 配置
OKX_API_KEY=your_api_key_here
OKX_SECRET_KEY=your_secret_key_here
OKX_PASSPHRASE=your_passphrase_here

# 服務埠
PORT=3001
"@
        Set-Content -Path "backend\.env" -Value $envContent -Encoding UTF8
        Write-Host "  ✅ backend\.env 已創建" -ForegroundColor Green
    }
    
    Write-Host ""
}

# 顯示後續步驟
function Show-NextSteps {
    Write-Host "╔════════════════════════════════════════════════════════╗" -ForegroundColor Green
    Write-Host "║              ✅ 設置完成！                               ║" -ForegroundColor Green
    Write-Host "╚════════════════════════════════════════════════════════╝" -ForegroundColor Green
    Write-Host ""
    
    Write-Host "📋 後續步驟:" -ForegroundColor Cyan
    Write-Host ""
    Write-Host "1️⃣  編輯 backend\.env 文件" -ForegroundColor Yellow
    Write-Host "   - 填入 OKX_API_KEY" -ForegroundColor Gray
    Write-Host "   - 填入 OKX_SECRET_KEY" -ForegroundColor Gray
    Write-Host "   - 填入 OKX_PASSPHRASE" -ForegroundColor Gray
    Write-Host "   來源: https://web3.okx.com/zh-hans" -ForegroundColor Gray
    Write-Host ""
    
    Write-Host "2️⃣  編輯 frontend/src/providers.tsx 文件" -ForegroundColor Yellow
    Write-Host "   - 將 'your-project-id' 替換為您的 WalletConnect 項目 ID" -ForegroundColor Gray
    Write-Host "   來源: https://cloud.walletconnect.com/" -ForegroundColor Gray
    Write-Host ""
    
    Write-Host "3️⃣  啟動應用" -ForegroundColor Yellow
    Write-Host "   終端 1 (後端):" -ForegroundColor Gray
    Write-Host "     cd backend" -ForegroundColor DarkGray
    Write-Host "     npm run dev" -ForegroundColor DarkGray
    Write-Host ""
    Write-Host "   終端 2 (前端):" -ForegroundColor Gray
    Write-Host "     cd frontend" -ForegroundColor DarkGray
    Write-Host "     npm run dev" -ForegroundColor DarkGray
    Write-Host ""
    
    Write-Host "4️⃣  訪問應用" -ForegroundColor Yellow
    Write-Host "   http://localhost:5173/" -ForegroundColor DarkCyan
    Write-Host ""
    
    Write-Host "📖 更多幫助: 查看 AGGREGATION_SETUP.md" -ForegroundColor Green
    Write-Host ""
}

# 主程序
function Main {
    Test-Prerequisites
    
    if (-not $SkipInstall) {
        Install-Dependencies
    }
    
    Setup-Environment
    Show-NextSteps
}

# 運行主程序
Main