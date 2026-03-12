#!/bin/bash

# Setup Guide for HanGit One-Click Asset Aggregation
# This script helps with initial configuration

echo "🚀 HanGit One-Click Asset Aggregation Setup"
echo "=========================================="
echo ""

# Check Node.js installation
echo "Checking Node.js installation..."
if ! command -v node &> /dev/null; then
    echo "❌ Node.js is not installed. Please install Node.js 18+ from nodejs.org"
    exit 1
fi
echo "✅ Node.js $(node --version) found"
echo ""

# Check npm installation
echo "Checking npm installation..."
if ! command -v npm &> /dev/null; then
    echo "❌ npm is not installed"
    exit 1
fi
echo "✅ npm $(npm --version) found"
echo ""

# Install dependencies
echo "Installing dependencies..."
echo "📦 Installing backend dependencies..."
cd backend
npm install
if [ $? -ne 0 ]; then
    echo "❌ Failed to install backend dependencies"
    exit 1
fi
echo "✅ Backend dependencies installed"

echo ""
echo "📦 Installing frontend dependencies..."
cd ../frontend
npm install
if [ $? -ne 0 ]; then
    echo "❌ Failed to install frontend dependencies"
    exit 1
fi
echo "✅ Frontend dependencies installed"

cd ..
echo ""
echo "=========================================="
echo "📋 Configuration Steps:"
echo "=========================================="
echo ""

# Prompt for OKX API credentials
echo "1️⃣  OKX API Credentials Setup"
echo "   Visit: https://web3.okx.com/zh-hans"
echo "   Get your API credentials and update backend/.env"
echo ""

# Prompt for WalletConnect setup
echo "2️⃣  WalletConnect Project ID Setup"
echo "   Visit: https://cloud.walletconnect.com/"
echo "   Create a new project and get your Project ID"
echo "   Update frontend/src/providers.tsx with the Project ID"
echo ""

# Check if .env exists
if [ ! -f "backend/.env" ]; then
    echo "3️⃣  Creating backend/.env file..."
    cp backend/.env.example backend/.env
    echo "   ⚠️  Please edit backend/.env with your OKX credentials"
fi

echo ""
echo "=========================================="
echo "🎯 Next Steps:"
echo "=========================================="
echo ""
echo "1. Edit backend/.env with OKX API credentials"
echo "2. Edit frontend/src/providers.tsx with WalletConnect Project ID"
echo "3. Run: npm run dev (in both backend and frontend directories)"
echo "4. Open http://localhost:5173/ in your browser"
echo ""
echo "✅ Setup complete!"