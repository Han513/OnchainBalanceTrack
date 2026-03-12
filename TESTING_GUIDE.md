# Testing Guide - One-Click Asset Aggregation

## Unit Testing

### Frontend Tests

#### Test Wallet Connection
```typescript
// test/components/WalletConnect.test.tsx
import { render, screen } from '@testing-library/react'
import { WalletConnect } from '@/components/WalletConnect'
import { useAccount } from 'wagmi'

jest.mock('wagmi')

test('shows connect button when not connected', () => {
  ;(useAccount as jest.Mock).mockReturnValue({ isConnected: false })
  render(<WalletConnect />)
  expect(screen.getByText('Connect Wallet')).toBeInTheDocument()
})

test('shows disconnect button when connected', () => {
  ;(useAccount as jest.Mock).mockReturnValue({
    isConnected: true,
    address: '0x1234567890123456789012345678901234567890'
  })
  render(<WalletConnect />)
  expect(screen.getByText('Disconnect')).toBeInTheDocument()
  expect(screen.getByText(/0x1234.../)).toBeInTheDocument()
})
```

#### Test Aggregation Page
```typescript
// test/components/AggregationPage.test.tsx
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { AggregationPage } from '@/components/AggregationPage'
import { useAccount } from 'wagmi'

jest.mock('wagmi')
jest.mock('@/hooks/useWalletBalance')

test('fetches assets on wallet connect', async () => {
  ;(useAccount as jest.Mock).mockReturnValue({
    isConnected: true,
    address: '0x1234567890123456789012345678901234567890'
  })

  global.fetch = jest.fn(() =>
    Promise.resolve({
      json: () => Promise.resolve({
        chains: [{
          chainName: 'Ethereum',
          tokens: [{
            symbol: 'USDC',
            balance: '100',
            usdValue: 100,
            address: '0xA0b86991c6218b36c1d19d4a2e9eb0ce3606eb48'
          }]
        }]
      })
    })
  )

  render(<AggregationPage />)
  
  await waitFor(() => {
    expect(screen.getByText('USDC')).toBeInTheDocument()
    expect(screen.getByText('100')).toBeInTheDocument()
  })
})

test('generates quotes when request button is clicked', async () => {
  ;(useAccount as jest.Mock).mockReturnValue({
    isConnected: true,
    address: '0x1234567890123456789012345678901234567890'
  })

  global.fetch = jest.fn()
    .mockReturnValueOnce(Promise.resolve({
      json: () => Promise.resolve({
        chains: [{
          chainName: 'Ethereum',
          tokens: [{
            symbol: 'USDC',
            balance: '100',
            usdValue: 100,
            address: '0xA0b86991c6218b36c1d19d4a2e9eb0ce3606eb48'
          }]
        }]
      })
    }))
    .mockReturnValueOnce(Promise.resolve({
      json: () => Promise.resolve({
        quotes: [{
          fromToken: 'USDC',
          toToken: 'ETH',
          amount: '100',
          expectedOutput: '0.05',
          gasFee: '0.001',
          estimatedTime: '30秒'
        }],
        totalExpected: 0.05,
        totalGas: 0.001
      })
    }))

  render(<AggregationPage />)

  const quoteButton = await screen.findByText('獲取報價')
  fireEvent.click(quoteButton)

  await waitFor(() => {
    expect(screen.getByText('0.05')).toBeInTheDocument()
  })
})
```

### Backend Tests

#### Test OKX API Integration
```typescript
// test/services/aggregation.test.ts
import { getAggregationQuote } from '@/services/aggregation/aggregationService'

describe('OKX Aggregation Service', () => {
  beforeEach(() => {
    process.env.OKX_API_KEY = 'test-key'
    process.env.OKX_SECRET_KEY = 'test-secret'
    process.env.OKX_PASSPHRASE = 'test-passphrase'
    
    // Mock fetch
    global.fetch = jest.fn()
  })

  test('handles missing API credentials', async () => {
    delete process.env.OKX_API_KEY
    
    expect(async () => {
      await getAggregationQuote([], '42161', 'ETH')
    }).rejects.toThrow('OKX API credentials not configured')
  })

  test('returns quotes for multiple assets', async () => {
    const mockResponse = {
      code: '0',
      data: [{
        toTokenAmount: '50000000000000000', // 0.05 ETH in wei
        estimatedGas: '100000000000000'
      }]
    }

    ;(global.fetch as jest.Mock).mockResolvedValue({
      ok: true,
      json: () => Promise.resolve(mockResponse)
    })

    const assets = [
      {
        symbol: 'USDC',
        balance: '100',
        usdValue: 100,
        chain: 'Ethereum',
        address: '0xA0b86991c6218b36c1d19d4a2e9eb0ce3606eb48'
      }
    ]

    const result = await getAggregationQuote(assets, '42161', 'ETH')

    expect(result.quotes).toHaveLength(1)
    expect(result.quotes[0].fromToken).toBe('USDC')
    expect(result.quotes[0].toToken).toBe('ETH')
  })
})
```

#### Test Security Module
```typescript
// test/services/security.test.ts
import { AggregationSecurity } from '@/services/aggregation/security'

describe('Aggregation Security', () => {
  test('identifies safe contracts', () => {
    const safeAddress = '0xA0b86991c6218b36c1d19d4a2e9eb0ce3606eb48'
    expect(AggregationSecurity.isSafeContract(safeAddress)).toBe(true)
  })

  test('rejects zero address', () => {
    const zeroAddress = '0x0000000000000000000000000000000000000000'
    expect(AggregationSecurity.isSafeContract(zeroAddress)).toBe(false)
  })

  test('rejects invalid addresses', () => {
    expect(AggregationSecurity.isSafeContract('not-an-address')).toBe(false)
    expect(AggregationSecurity.isSafeContract('0x123')).toBe(false)
  })

  test('validates wallet types', () => {
    expect(AggregationSecurity.validateWalletSecurity('metamask')).toBe(true)
    expect(AggregationSecurity.validateWalletSecurity('okx')).toBe(true)
    expect(AggregationSecurity.validateWalletSecurity('walletconnect')).toBe(true)
    expect(AggregationSecurity.validateWalletSecurity('unknown')).toBe(false)
  })

  test('adds human-like delays', async () => {
    const start = Date.now()
    await AggregationSecurity.addHumanDelay(100, 200)
    const elapsed = Date.now() - start
    
    expect(elapsed).toBeGreaterThanOrEqual(100)
    expect(elapsed).toBeLessThanOrEqual(300) // Some buffer
  })

  test('randomizes gas prices within range', () => {
    const basePrice = 100
    const randomized = AggregationSecurity.randomizeGasPrice(basePrice)
    
    // Should be within ±5%
    expect(randomized).toBeGreaterThanOrEqual(basePrice * 0.95)
    expect(randomized).toBeLessThanOrEqual(basePrice * 1.05)
  })
})
```

#### Test Transaction Routes
```typescript
// test/routes/transaction.test.ts
import request from 'supertest'
import app from '@/index'

describe('Transaction Routes', () => {
  beforeEach(() => {
    process.env.OKX_API_KEY = 'test-key'
    process.env.OKX_SECRET_KEY = 'test-secret'
    process.env.OKX_PASSPHRASE = 'test-passphrase'
    
    global.fetch = jest.fn()
  })

  test('POST /api/transaction/simulate requires params', async () => {
    const response = await request(app)
      .post('/api/transaction/simulate')
      .send({})

    expect(response.status).toBe(400)
    expect(response.body.error).toBe('Missing required parameters')
  })

  test('POST /api/transaction/broadcast calls OKX API', async () => {
    const mockOKXResponse = {
      code: '0',
      data: [{
        orderId: 'test-order-123',
        txHash: '0xabcdef...'
      }]
    }

    ;(global.fetch as jest.Mock).mockResolvedValue({
      ok: true,
      json: () => Promise.resolve(mockOKXResponse)
    })

    const response = await request(app)
      .post('/api/transaction/broadcast')
      .send({
        signedTx: '0x1234567890...',
        chainIndex: '42161',
        address: '0x1234567890123456789012345678901234567890'
      })

    expect(response.status).toBe(200)
    expect(response.body.data[0].txHash).toBe('0xabcdef...')
  })
})
```

## Integration Testing

### End-to-End Test Flow

```typescript
// test/e2e/aggregation.e2e.ts
import { chromium } from 'playwright'

describe('One-Click Asset Aggregation E2E', () => {
  let browser, context, page

  beforeAll(async () => {
    browser = await chromium.launch()
  })

  afterAll(async () => {
    await browser.close()
  })

  beforeEach(async () => {
    context = await browser.createBrowserContext()
    page = await context.newPage()
    await page.goto('http://localhost:5173/')
  })

  test('complete aggregation flow', async () => {
    // 1. Navigate to aggregation page
    await page.click('text=一鍵歸集')
    await page.waitForSelector('text=連接您的錢包')

    // 2. Connect wallet (simulated)
    // In real test, use Playwright's wallet connection support
    
    // 3. Select target chain
    await page.selectOption('select:nth-of-type(1)', '42161')
    
    // 4. Select target token
    await page.selectOption('select:nth-of-type(2)', 'ETH')
    
    // 5. Get quotes
    await page.click('text=獲取報價')
    await page.waitForSelector('text=總計預期獲得')
    
    // 6. Verify quotes are displayed
    const expectedOutput = await page.locator('text=/\\d+\\.\\d+ ETH/').first()
    expect(expectedOutput).toBeTruthy()
  })
})
```

## Manual Testing Checklist

### Testnet Setup (Recommended First Steps)

- [ ] Use Sepolia testnet for Ethereum testing
- [ ] Use Mumbai testnet for Polygon testing
- [ ] Use Arbitrum Sepolia for Arbitrum testing
- [ ] Get testnet ETH/tokens from faucets

### Test Scenarios

#### Scenario 1: Simple Single-Asset Swap
1. [ ] Connect wallet with 10 USDC on Ethereum
2. [ ] Select Arbitrum as target chain
3. [ ] Select ETH as target token
4. [ ] Get quotes
5. [ ] Verify expected output is realistic (around 0.005 ETH)
6. [ ] Verify gas fee is reasonable
7. [ ] Execute aggregation
8. [ ] Confirm transaction in block explorer

#### Scenario 2: Multi-Asset Aggregation
1. [ ] Connect wallet with multiple assets:
   - 10 USDC (Ethereum)
   - 5 USDT (Polygon)
   - 100 DAI (Optimism)
2. [ ] Select target as Arbitrum + ETH
3. [ ] Get quotes
4. [ ] Verify all three assets have quotes
5. [ ] Total expected output should be sum of all quotes
6. [ ] Execute and verify all swaps succeed

#### Scenario 3: Error Handling
1. [ ] Test with insufficient balance
2. [ ] Test with unsupported token
3. [ ] Test with network disconnection (pause backend)
4. [ ] Test with invalid contract address
5. [ ] Verify error messages are clear

#### Scenario 4: Anti-Bot Effectiveness
1. [ ] Rapid successive requests should be slowed
2. [ ] Gas prices should vary slightly between calls
3. [ ] Timing between swaps should be random
4. [ ] No pattern should be observable

### Performance Testing

```bash
# Test API response times
ab -n 100 -c 10 http://localhost:3001/api/aggregation/quote

# Monitor memory usage
node --max-old-space-size=512 server.js
```

### Security Testing

- [ ] Test with known malicious contracts
- [ ] Verify private keys are never logged
- [ ] Check network requests in DevTools (should not see private data)
- [ ] Test gas price variations are within expected range
- [ ] Verify MEV protection headers are present

## Tracing & Debugging

### Enable Detailed Logging

Frontend:
```typescript
// src/hooks/useWalletBalance.ts
const DEBUG = true
if (DEBUG) console.log('Assets fetched:', data)
```

Backend:
```typescript
// src/services/aggregation/aggregationService.ts
console.log('OKX Request:', { requestPath, body })
console.log('OKX Response:', quote)
```

### Network Traffic Inspection

Use DevTools Network tab to:
1. Verify request headers include correct auth
2. Check response times
3. Monitor payload sizes
4. Verify no sensitive data in logs

### Common Issues

| Issue | Solution |
|-------|----------|
| CORS errors | Check vite.config.ts proxy settings |
| OKX 503 | Check OKX API status page |
| Wallet not connecting | Clear cache, check projectId |
| Low quotes | Check token pair supports on OKX |
| Gas estimation off | Network congestion, try again later |