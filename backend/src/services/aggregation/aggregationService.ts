import crypto from 'crypto';
import { AggregationSecurity } from './security.js';

const OKX_RETRY_MAX = 3;
const OKX_RETRY_BASE_MS = 1000;

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

interface Asset {
  symbol: string;
  balance: string;
  usdValue: number;
  chain: string;
  address: string;
}

interface Quote {
  fromToken: string;
  toToken: string;
  amount: string;
  expectedOutput: string; // in token units
  expectedUsd?: number;   // value in USD
  gasFee: string;
  estimatedTime: string;
  /** 來源鏈 ID（用於 build-transaction 按鏈建交易） */
  chainId?: string;
}

/** 與 quotes 一一對應的資產，用於 build-transaction */
export interface QuoteAsset {
  chain: string;
  address: string;
  symbol: string;
  balance: string;
}

interface AggregationResult {
  quotes: Quote[];
  /** 與 quotes 同序的資產列表，供 build-transaction 使用 */
  quoteAssets: QuoteAsset[];
  totalExpected: number;         // token amount
  totalExpectedUsd?: number;     // USD equivalent of tokens
  totalGas: number;
  /** 說明各鏈已預留 gas，避免餘額歸零 */
  gasReserveNote?: string;
  /** 當有「非目標鏈」資產時說明：目前僅換成該鏈原生代幣，尚未跨鏈橋至目標鏈 */
  aggregationScopeNote?: string;
}

/** aggregator/quote 回傳格式（用於報價） */
interface OKXSwapQuote {
  code: string;
  data: Array<{
    fromToken?: { decimal?: string; decimals?: number };
    toToken?: { decimal?: string; decimals?: number };
    fromTokenAmount?: string;
    toTokenAmount?: string;
    estimatedGas?: string;
    estimateGasFee?: string;
  }>;
}

// OKX API signature: POST with body
function signOKXRequest(
  method: string,
  requestPath: string,
  body: string,
  secretKey: string
): { sign: string; timestamp: string } {
  const timestamp = new Date().toISOString();
  const prehash = body ? timestamp + method + requestPath + body : timestamp + method + requestPath;
  const hmac = crypto.createHmac('sha256', secretKey);
  hmac.update(prehash);
  const sign = hmac.digest('base64');
  return { sign, timestamp };
}

// OKX API signature: GET with query string (queryString 需含 ? 前綴或完整 "?key=val&...")
function signOKXGetRequest(
  requestPath: string,
  queryString: string,
  secretKey: string
): { sign: string; timestamp: string } {
  const timestamp = new Date().toISOString();
  const stringToSign = timestamp + 'GET' + requestPath + queryString;
  const hmac = crypto.createHmac('sha256', secretKey);
  hmac.update(stringToSign);
  const sign = hmac.digest('base64');
  return { sign, timestamp };
}

/** OKX 使用的原生代幣地址（EVM 通用） */
const NATIVE_TOKEN_ADDRESS = '0xEeeeeEeeeEeEeeEeEeEeeEEEeeeeEeeeeeeeEEeE';

/** 各鏈 USDT 合約地址（chainIndex -> address） */
const USDT_BY_CHAIN: Record<string, string> = {
  '1': '0xdAC17F958D2ee523a2206206994597C13D831ec7',
  '56': '0x55d398326f99059fF775485246999027B3197955',
  '137': '0xc2132D05D31c914a87C6611C10748AEb04B58e8F',
  '42161': '0xfd086bC7CD5C481DCC9C85ebe478A1C0b69FCbb9',
  '10': '0x94b008aA00579c1307B0EF2c499aD98a8ce58e58',
  '8453': '0x0000000000000000000000000000000000000000',
};

/** 各鏈 USDC 合約地址 */
const USDC_BY_CHAIN: Record<string, string> = {
  '1': '0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48',
  '56': '0x8AC76a51cc950d9822D68b83fE1Ad97B32Cd580d',
  '137': '0x2791Bca1f2de4661ED88A30C99A7a9449Aa84174',
  '42161': '0xaf88d065e77c8cC2239327C5EDb3A432268e5831',
  '10': '0x0b2C639c533813f4Aa9D7837CAf62653d097Ff85',
  '8453': '0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913',
};

/** 取得在指定鏈上「目標代幣」的合約地址（用於 swap 的 toToken） */
function getToTokenAddressForChain(chainIndex: string, targetToken: string): string {
  const upper = targetToken.toUpperCase();
  if (upper === 'ETH' || upper === 'BNB' || upper === 'MATIC') return NATIVE_TOKEN_ADDRESS;
  if (upper === 'USDT') return USDT_BY_CHAIN[chainIndex] || NATIVE_TOKEN_ADDRESS;
  if (upper === 'USDC') return USDC_BY_CHAIN[chainIndex] || NATIVE_TOKEN_ADDRESS;
  return NATIVE_TOKEN_ADDRESS;
}

/** 將小數金額轉為最小單位（wei/units）。使用字串運算避免浮點精度問題 */
function amountToMinimalUnits(amount: string, decimals: number): string {
  const trimmed = amount.trim();
  if (!trimmed || trimmed === '-') return '0';
  const s = trimmed.startsWith('-') ? trimmed.slice(1) : trimmed;
  const parts = s.split('.');
  const intPart = (parts[0] || '0').replace(/^0+/, '') || '0';
  const fracPart = (parts[1] || '').slice(0, decimals).padEnd(decimals, '0');
  const combined = (intPart === '0' ? '' : intPart) + fracPart;
  const result = combined.replace(/^0+/, '') || '0';
  return result;
}

/** 依 symbol 推斷 decimals */
function getDecimalsForSymbol(symbol: string): number {
  const upper = symbol.toUpperCase();
  if (upper === 'USDT' || upper === 'USDC') return 6;
  return 18;
}

/** OKX DEX 單鏈報價：使用 dex/aggregator/quote（GET），僅支援同鏈；跨鏈時回傳 null 由 mock 計算 */
async function getOKXSwapQuote(
  fromToken: string,
  toToken: string,
  amountMinimal: string,
  fromChain: string,
  toChain: string,
  apiKey: string,
  secretKey: string,
  passphrase: string
): Promise<OKXSwapQuote | null> {
  if (fromChain !== toChain) return null;
  try {
    const requestPath = '/api/v6/dex/aggregator/quote';
    const params: Record<string, string> = {
      chainIndex: fromChain,
      fromTokenAddress: fromToken,
      toTokenAddress: toToken,
      amount: amountMinimal,
      swapMode: 'exactIn',
    };
    const qs = new URLSearchParams(params).toString();
    const queryString = '?' + qs;

    const { sign, timestamp } = signOKXGetRequest(requestPath, queryString, secretKey);

    const response = await fetch('https://web3.okx.com' + requestPath + queryString, {
      method: 'GET',
      headers: {
        'OK-ACCESS-KEY': apiKey,
        'OK-ACCESS-SIGN': sign,
        'OK-ACCESS-TIMESTAMP': timestamp,
        'OK-ACCESS-PASSPHRASE': passphrase,
      },
    });

    if (!response.ok) {
      console.error('OKX aggregator/quote error:', response.status, response.statusText);
      return null;
    }

    const json = await response.json();
    return json;
  } catch (error) {
    console.error('Failed to get OKX swap quote:', error);
    return null;
  }
}

/** 是否為原生代幣（不需 approve） */
function isNativeTokenAddress(addr: string): boolean {
  if (!addr || !addr.startsWith('0x')) return true;
  const a = addr.toLowerCase();
  return a === '0xeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeee' || a === '0x0000000000000000000000000000000000000000';
}

/** OKX 授權交易：取得 approve(spender, amount) 的 calldata，授權數量為本次兌換數量（非無限，降低風險） */
async function getOKXApproveTransaction(
  chainIndex: string,
  tokenContractAddress: string,
  approveAmountMinimal: string,
  apiKey: string,
  secretKey: string,
  passphrase: string
): Promise<{ to: string; data: string; value: string; gas: string } | null> {
  try {
    const requestPath = '/api/v6/dex/aggregator/approve-transaction';
    const params: Record<string, string> = {
      chainIndex,
      tokenContractAddress,
      approveAmount: approveAmountMinimal,
    };
    const qs = new URLSearchParams(params).toString();
    const queryString = '?' + qs;

    const { sign, timestamp } = signOKXGetRequest(requestPath, queryString, secretKey);

    const projectId = process.env.OKX_PROJECT_ID;
    const approveHeaders: Record<string, string> = {
      'OK-ACCESS-KEY': apiKey,
      'OK-ACCESS-SIGN': sign,
      'OK-ACCESS-TIMESTAMP': timestamp,
      'OK-ACCESS-PASSPHRASE': passphrase,
    };
    if (projectId) approveHeaders['OK-ACCESS-PROJECT'] = projectId;

    const url = `https://web3.okx.com${requestPath}${queryString}`;
    let lastStatus = 0;
    let lastText = '';
    for (let attempt = 0; attempt < OKX_RETRY_MAX; attempt++) {
      const response = await fetch(url, {
        method: 'GET',
        headers: approveHeaders,
      });
      lastStatus = response.status;
      if (response.status === 429) {
        const waitMs = OKX_RETRY_BASE_MS * Math.pow(2, attempt);
        console.warn('OKX approve-transaction 429, retry after', waitMs, 'ms, attempt', attempt + 1);
        await sleep(waitMs);
        continue;
      }
      if (!response.ok) {
        lastText = await response.text();
        console.error('OKX approve-transaction error:', response.status, lastText);
        return null;
      }

      const json = await response.json();
      if (json.code !== '0' || !json.data?.length) return null;

      const item = json.data[0] as { data?: string; gasLimit?: string; gasPrice?: string };
      if (!item?.data) return null;

      // 驗證 approve calldata 中的 amount：approve(address,uint256) 最後 32 bytes 為 amount
      const dataHex = (item.data || '').toLowerCase().replace(/^0x/, '');
      if (dataHex.length >= 136) {
        const amountHex = dataHex.slice(-64);
        const amountInData = BigInt('0x' + amountHex);
        const requested = BigInt(approveAmountMinimal);
        const badAmount = 10000n; // 0.01 USDT
        if (amountInData === badAmount && requested !== badAmount) {
          console.error('[getOKXApproveTransaction] OKX 回傳 approve 金額為 0.01(10000)，與請求', approveAmountMinimal, '不符，拒絕使用');
          return null;
        }
        if (amountInData !== requested) {
          console.warn('[getOKXApproveTransaction] approve 金額不符: 請求=', approveAmountMinimal, 'calldata=', amountInData.toString());
        }
        console.log('[getOKXApproveTransaction] 驗證 approve 金額: 請求=', approveAmountMinimal, 'calldata=', amountInData.toString());
      }

      return {
        to: tokenContractAddress,
        data: item.data,
        value: '0',
        gas: item.gasLimit || '65000',
      };
    }
    console.error('OKX approve-transaction still 429 after retries:', lastStatus, lastText);
    return null;
  } catch (error) {
    console.error('getOKXApproveTransaction error:', error);
    return null;
  }
}

/** OKX 聚合器 Swap：取得可簽名的交易數據（單鏈，最佳路徑） */
interface OKXSwapTx {
  to: string;
  data: string;
  value: string;
  gas: string;
  gasPrice?: string;
  maxPriorityFeePerGas?: string;
  minReceiveAmount?: string;
}

async function getOKXAggregatorSwap(
  chainIndex: string,
  fromTokenAddress: string,
  toTokenAddress: string,
  amountMinimalUnits: string,
  userWalletAddress: string,
  slippagePercent: string,
  apiKey: string,
  secretKey: string,
  passphrase: string
): Promise<OKXSwapTx | null> {
  try {
    const requestPath = '/api/v6/dex/aggregator/swap';
    const params: Record<string, string> = {
      chainIndex,
      amount: amountMinimalUnits,
      swapMode: 'exactIn',
      fromTokenAddress,
      toTokenAddress,
      slippagePercent,
      userWalletAddress,
    };
    const qs = new URLSearchParams(params).toString();
    const queryString = '?' + qs;

    console.log('[getOKXAggregatorSwap]', {
      chainIndex,
      amount: amountMinimalUnits,
      fromTokenAddress: fromTokenAddress.slice(0, 10) + '...',
      toTokenAddress: toTokenAddress.slice(0, 10) + '...',
    });

    const { sign, timestamp } = signOKXGetRequest(requestPath, queryString, secretKey);

    const projectId = process.env.OKX_PROJECT_ID?.trim();
    const headers: Record<string, string> = {
      'OK-ACCESS-KEY': apiKey,
      'OK-ACCESS-SIGN': sign,
      'OK-ACCESS-TIMESTAMP': timestamp,
      'OK-ACCESS-PASSPHRASE': passphrase,
    };
    if (projectId) headers['OK-ACCESS-PROJECT'] = projectId;

    const url = `https://web3.okx.com${requestPath}${queryString}`;
    let lastStatus = 0;
    let lastText = '';
    for (let attempt = 0; attempt < OKX_RETRY_MAX; attempt++) {
      const response = await fetch(url, {
        method: 'GET',
        headers,
      });
      lastStatus = response.status;
      if (response.status === 429) {
        const waitMs = OKX_RETRY_BASE_MS * Math.pow(2, attempt);
        console.warn('OKX aggregator swap 429, retry after', waitMs, 'ms, attempt', attempt + 1);
        await sleep(waitMs);
        continue;
      }
      if (!response.ok) {
        lastText = await response.text();
        console.error('OKX aggregator swap error:', response.status, lastText);
        return null;
      }

      const json = await response.json();
      if (json.code !== '0' || !json.data?.length) {
        console.warn('[getOKXAggregatorSwap] API 無數據:', json.code, json.msg);
        return null;
      }

      const item = json.data[0] as {
        routerResult?: { fromTokenAmount?: string; toTokenAmount?: string };
        fromTokenAmount?: string;
        tx?: { to: string; data: string; value?: string; gas?: string; gasLimit?: string; gasPrice?: string; maxPriorityFeePerGas?: string; minReceiveAmount?: string };
      };
      const tx = item.tx;
      if (!tx?.to || !tx?.data) return null;

      const returnedAmount = item.routerResult?.fromTokenAmount ?? item.fromTokenAmount;
      const dataHex = (tx.data || '').toLowerCase().replace(/^0x/, '');

      const amountPaddedHex = BigInt(amountMinimalUnits).toString(16).padStart(64, '0');
      const badAmountPaddedHex = '0000000000000000000000000000000000000000000000000000000000002710';
      const hasOurAmount = dataHex.includes(amountPaddedHex);
      const hasBadAmount = dataHex.includes(badAmountPaddedHex);

      // 解碼常見結構中的主金額：selector(4) 後第 4 個 32-byte 常為 amount，offset 8+3*64=200
      let decodedMainAmount = '';
      if (dataHex.length >= 264) {
        const amountWord = dataHex.slice(200, 264);
        const val = BigInt('0x' + amountWord);
        decodedMainAmount = val.toString();
      }

      console.log('[getOKXAggregatorSwap] OKX 響應摘要:', {
        requested: amountMinimalUnits,
        returnedAmount: returnedAmount ?? '(無)',
        decodedMainAmountInCalldata: decodedMainAmount || '(無法解碼)',
        'tx.data 含請求金額': hasOurAmount,
        'tx.data 含 0.01(10000)': hasBadAmount,
      });

      if (hasBadAmount) {
        console.error('[getOKXAggregatorSwap] tx.data 內含 0.01 USDT 編碼，與請求不符，拒絕使用');
        return null;
      }

      // 若成功解碼主金額，檢查是否為 10000（常見 OKX 錯誤）
      if (decodedMainAmount && decodedMainAmount === '10000') {
        const requested = BigInt(amountMinimalUnits);
        if (requested > 10000n) {
          console.error('[getOKXAggregatorSwap] 解碼出的主金額為 10000，與請求', amountMinimalUnits, '不符，拒絕使用');
          return null;
        }
      }

      if (!hasOurAmount) {
        console.warn('[getOKXAggregatorSwap] tx.data 未包含請求金額 hex，OKX 可能使用不同編碼');
        if (process.env.DEBUG_AGGR) {
          console.log('[DEBUG] data 前 300 字元:', (tx.data || '').slice(0, 300));
        }
      }

      if (returnedAmount && returnedAmount !== amountMinimalUnits) {
        try {
          const reqNum = BigInt(amountMinimalUnits);
          const retNum = BigInt(returnedAmount);
          const ratio = reqNum > 0n ? Number(retNum * 10000n / reqNum) / 10000 : 0;
          console.warn('[getOKXAggregatorSwap] API 回傳的 fromTokenAmount 與請求不符:', {
            requested: amountMinimalUnits,
            returned: returnedAmount,
            ratio: ratio.toFixed(4),
          });
          if (ratio < 0.01 && ratio > 0) {
            console.error('[getOKXAggregatorSwap] 回傳金額嚴重偏小，拒絕使用此交易');
            return null;
          }
        } catch {
          console.warn('[getOKXAggregatorSwap] API 回傳的 fromTokenAmount 與請求不符:', {
            requested: amountMinimalUnits,
            returned: returnedAmount,
          });
        }
      } else if (!returnedAmount) {
        console.warn('[getOKXAggregatorSwap] OKX 未回傳 fromTokenAmount');
      }

      console.log('[getOKXAggregatorSwap] 驗證通過，使用此筆交易');
      return {
        to: tx.to,
        data: tx.data,
        value: tx.value || '0',
        gas: tx.gas || '300000',
        gasPrice: tx.gasPrice,
        maxPriorityFeePerGas: tx.maxPriorityFeePerGas,
        minReceiveAmount: tx.minReceiveAmount,
      };
    }
    console.error('OKX aggregator swap still 429 after retries:', lastStatus, lastText);
    return null;
  } catch (error) {
    console.error('getOKXAggregatorSwap error:', error);
    return null;
  }
}

/** OKX v5 跨鏈 quote：取得報價與 bridgeId，build-tx 建議先取 quote 並傳 bridgeId */
async function getOKXCrossChainQuote(
  fromChainId: string,
  toChainId: string,
  fromTokenAddress: string,
  toTokenAddress: string,
  amountMinimalUnits: string,
  slippagePercent: string,
  apiKey: string,
  secretKey: string,
  passphrase: string
): Promise<{ bridgeId?: number; toTokenAmount?: string } | null> {
  try {
    const requestPath = '/api/v5/dex/cross-chain/quote';
    const params: Record<string, string> = {
      fromChainId,
      toChainId,
      fromTokenAddress: fromTokenAddress.toLowerCase(),
      toTokenAddress: toTokenAddress.toLowerCase(),
      amount: amountMinimalUnits,
      slippage: slippagePercent,
    };
    const qs = new URLSearchParams(params).toString();
    const queryString = '?' + qs;

    const { sign, timestamp } = signOKXGetRequest(requestPath, queryString, secretKey);
    const projectId = process.env.OKX_PROJECT_ID?.trim();
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      'OK-ACCESS-KEY': apiKey,
      'OK-ACCESS-SIGN': sign,
      'OK-ACCESS-TIMESTAMP': timestamp,
      'OK-ACCESS-PASSPHRASE': passphrase,
    };
    if (projectId) headers['OK-ACCESS-PROJECT'] = projectId;

    const url = `https://web3.okx.com${requestPath}${queryString}`;
    const response = await fetch(url, { method: 'GET', headers });
    if (!response.ok) {
      const text = await response.text();
      console.warn('[getOKXCrossChainQuote] HTTP', response.status, text?.slice(0, 200));
      return null;
    }

    const json = await response.json();
    if (json.code !== '0' || !json.data?.length) {
      const hint = String(json.code) === '50050'
        ? '（quote 亦 50050：跨鏈服務可能未開通，請至 OKX 開發者中心檢查專案是否啟用 DEX/跨鏈）'
        : '';
      console.warn('[getOKXCrossChainQuote] 無數據:', json.code, json.msg, hint);
      return null;
    }

    const d = json.data[0] as {
      routerList?: Array<{ router?: { bridgeId?: number } }>;
      router?: { bridgeId?: number };
      toTokenAmount?: string;
    };
    const bridgeId = d.routerList?.[0]?.router?.bridgeId ?? d.router?.bridgeId;
    return { bridgeId, toTokenAmount: d.toTokenAmount };
  } catch (e) {
    console.error('[getOKXCrossChainQuote] error:', e);
    return null;
  }
}

/** OKX v5 跨鏈：取得一筆在「來源鏈」簽名的交易，完成後資產會到「目標鏈」的目標代幣 */
interface OKXCrossChainTx {
  to: string;
  data: string;
  value: string;
  gas: string;
  gasPrice?: string;
  maxPriorityFeePerGas?: string;
}
/** 跨鏈 build-tx 回傳的報價資訊（用於歸集預覽） */
interface OKXCrossChainQuote {
  toTokenAmount: string;  // 最小單位
  toTokenDecimals: number;
}

async function getOKXCrossChainBuildTx(
  fromChainId: string,
  toChainId: string,
  fromTokenAddress: string,
  toTokenAddress: string,
  amountMinimalUnits: string,
  userWalletAddress: string,
  slippagePercent: string,
  apiKey: string,
  secretKey: string,
  passphrase: string,
  bridgeId?: number
): Promise<(OKXCrossChainTx & { quote?: OKXCrossChainQuote }) | null> {
  try {
    const requestPath = '/api/v5/dex/cross-chain/build-tx';
    const params: Record<string, string> = {
      fromChainId,
      toChainId,
      fromTokenAddress: fromTokenAddress.toLowerCase(),
      toTokenAddress: toTokenAddress.toLowerCase(),
      amount: amountMinimalUnits,
      slippage: slippagePercent,
      userWalletAddress: userWalletAddress.toLowerCase(),
    };
    if (bridgeId != null) params.bridgeId = String(bridgeId);
    const qs = new URLSearchParams(params).toString();
    const queryString = '?' + qs;

    const { sign, timestamp } = signOKXGetRequest(requestPath, queryString, secretKey);

    const projectId = process.env.OKX_PROJECT_ID?.trim();
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      'OK-ACCESS-KEY': apiKey,
      'OK-ACCESS-SIGN': sign,
      'OK-ACCESS-TIMESTAMP': timestamp,
      'OK-ACCESS-PASSPHRASE': passphrase,
    };
    if (projectId) headers['OK-ACCESS-PROJECT'] = projectId;

    const url = `https://web3.okx.com${requestPath}${queryString}`;
    let lastStatus = 0;
    let lastText = '';
    for (let attempt = 0; attempt < OKX_RETRY_MAX; attempt++) {
      const response = await fetch(url, { method: 'GET', headers });
      lastStatus = response.status;
      if (response.status === 429) {
        const waitMs = OKX_RETRY_BASE_MS * Math.pow(2, attempt);
        console.warn('OKX cross-chain build-tx 429, retry after', waitMs, 'ms, attempt', attempt + 1);
        await sleep(waitMs);
        continue;
      }
      if (!response.ok) {
        lastText = await response.text();
        console.error('OKX cross-chain build-tx error:', lastStatus, lastText);
        return null;
      }

      const json = await response.json();
      if (json.code !== '0' || !json.data?.length) {
        const hint = !projectId && (json.code === '50050' || /unavailable/i.test(String(json.msg)))
          ? '（提示：跨鏈 API 需 OK-ACCESS-PROJECT，請在 .env 設定 OKX_PROJECT_ID）'
          : '';
        console.warn('OKX cross-chain build-tx no data:', json.code, json.msg, json.data?.length, hint);
        if (String(json.code) === '50050') {
          console.warn('[50050 排查] OK-ACCESS-PROJECT:', projectId ? `${projectId.slice(0, 8)}...` : '未設定',
            '| 請確認：1) OKX 開發者中心該專案已啟用 DEX/跨鏈 2) API Key 與 Project 屬同一賬戶',
            '| 完整響應:', JSON.stringify(json));
        }
        return null;
      }

      const item = json.data[0] as {
        toTokenAmount?: string;
        tx?: {
          to: string;
          data: string;
          value?: string;
          gasLimit?: string;
          gas?: string;
          gasPrice?: string;
          maxPriorityFeePerGas?: string;
        };
      };
      const tx = item.tx;
      if (!tx?.to || !tx?.data) return null;

      const toDecimals = targetTokenDecimals(toTokenAddress, toChainId);
      const quote: OKXCrossChainQuote | undefined = item.toTokenAmount
        ? { toTokenAmount: item.toTokenAmount, toTokenDecimals: toDecimals }
        : undefined;

      return {
        to: tx.to,
        data: tx.data,
        value: tx.value ?? '0',
        gas: tx.gasLimit ?? tx.gas ?? '300000',
        gasPrice: tx.gasPrice,
        maxPriorityFeePerGas: (tx as { maxPriorityFeePerGas?: string }).maxPriorityFeePerGas,
        quote,
      };
    }
    console.error('OKX cross-chain build-tx still 429 after retries:', lastStatus, lastText);
    return null;
  } catch (error) {
    console.error('getOKXCrossChainBuildTx error:', error);
    return null;
  }
}

/** OKX 跨鏈狀態查詢：依源鏈 txHash 查詢跨鏈兌換結果 */
export interface OKXCrossChainStatus {
  status: 'PENDING' | 'SUCCESS' | 'FAILURE';
  detailStatus?: string;  // WAITING, FROM_SUCCESS, FROM_FAILURE, BRIDGE_PENDING, BRIDGE_SUCCESS, SUCCESS, REFUND
  fromChainId?: string;
  toChainId?: string;
  fromTxHash?: string;
  toTxHash?: string;
  fromAmount?: string;
  toAmount?: string;
  errorMsg?: string;
  sourceChainGasfee?: string;
  destinationChainGasfee?: string;
  crossChainFee?: { symbol?: string; amount?: string };
}

export async function getOKXCrossChainStatus(
  hash: string,
  chainId?: string
): Promise<OKXCrossChainStatus | null> {
  const apiKey = process.env.OKX_API_KEY;
  const secretKey = process.env.OKX_SECRET_KEY;
  const passphrase = process.env.OKX_PASSPHRASE;
  const projectId = process.env.OKX_PROJECT_ID;

  if (!apiKey || !secretKey || !passphrase) return null;

  try {
    const requestPath = '/api/v5/dex/cross-chain/status';
    const params: Record<string, string> = { hash };
    if (chainId) params.chainId = chainId;
    const qs = new URLSearchParams(params).toString();
    const queryString = '?' + qs;

    const { sign, timestamp } = signOKXGetRequest(requestPath, queryString, secretKey);
    const headers: Record<string, string> = {
      'OK-ACCESS-KEY': apiKey,
      'OK-ACCESS-SIGN': sign,
      'OK-ACCESS-TIMESTAMP': timestamp,
      'OK-ACCESS-PASSPHRASE': passphrase,
    };
    if (projectId) headers['OK-ACCESS-PROJECT'] = projectId;

    const url = `https://web3.okx.com${requestPath}${queryString}`;
    const response = await fetch(url, { method: 'GET', headers });
    if (!response.ok) return null;

    const json = await response.json();
    if (json.code !== '0' || !json.data?.length) return null;

    const d = json.data[0] as {
      status?: string;
      detailStatus?: string;
      fromChainId?: string;
      toChainId?: string;
      fromTxHash?: string;
      toTxHash?: string;
      fromAmount?: string;
      toAmount?: string;
      errorMsg?: string;
      sourceChainGasfee?: string;
      destinationChainGasfee?: string;
      crossChainFee?: { symbol?: string; amount?: string };
    };

    return {
      status: (d.status === 'SUCCESS' || d.status === 'FAILURE' ? d.status : 'PENDING') as 'PENDING' | 'SUCCESS' | 'FAILURE',
      detailStatus: d.detailStatus,
      fromChainId: d.fromChainId,
      toChainId: d.toChainId,
      fromTxHash: d.fromTxHash,
      toTxHash: d.toTxHash,
      fromAmount: d.fromAmount,
      toAmount: d.toAmount,
      errorMsg: d.errorMsg,
      sourceChainGasfee: d.sourceChainGasfee,
      destinationChainGasfee: d.destinationChainGasfee,
      crossChainFee: d.crossChainFee,
    };
  } catch (error) {
    console.error('getOKXCrossChainStatus error:', error);
    return null;
  }
}

function targetTokenDecimals(toTokenAddress: string, toChainId: string): number {
  const native = '0xEeeeeEeeeEeEeeEeEeEeeEEEeeeeEeeeeeeeEEeE'.toLowerCase();
  if (toTokenAddress.toLowerCase() === native) return 18;
  const upper = toTokenAddress.toUpperCase();
  if (USDT_BY_CHAIN[toChainId]?.toLowerCase() === toTokenAddress.toLowerCase()) return 6;
  if (USDC_BY_CHAIN[toChainId]?.toLowerCase() === toTokenAddress.toLowerCase()) return 6;
  return 18;
}

// Map chain names to OKX chain indices（前端 balance API 回傳 chain.name 如 "BNB Smart Chain"、"Arbitrum One"，需一併支援）
const CHAIN_NAME_TO_INDEX: Record<string, string> = {
  'Ethereum': '1',
  'BSC': '56',
  'BNB Smart Chain': '56',
  'Arbitrum': '42161',
  'Arbitrum One': '42161',
  'Polygon': '137',
  'Optimism': '10',
  'Base': '8453',
};

/** chainId（字串）→ 鏈名，用於排序時判斷是否為目標鏈 */
const CHAIN_INDEX_TO_NAME: Record<string, string> = {
  '1': 'Ethereum',
  '56': 'BSC',
  '42161': 'Arbitrum',
  '137': 'Polygon',
  '10': 'Optimism',
  '8453': 'Base',
};

/** 每條鏈預留的原生代幣數量（用於 gas），避免歸集後餘額歸零無法付 gas。單位：與鏈上 balance 一致（小數） */
const MIN_NATIVE_RESERVE_PER_CHAIN: Record<string, string> = {
  'Ethereum': '0.001',   // ~1 筆簡單交易
  'Arbitrum': '0.0003',
  'Arbitrum One': '0.0003',
  'BSC': '0.0002',
  'BNB Smart Chain': '0.0002',
  'Polygon': '0.0002',
  'Optimism': '0.0003',
  'Base': '0.0002',
};

/** 鏈名 → 該鏈原生代幣 symbol（用於判斷是否要預留） */
const CHAIN_NATIVE_SYMBOL: Record<string, string> = {
  'Ethereum': 'ETH',
  'Arbitrum': 'ETH',
  'Arbitrum One': 'ETH',
  'BSC': 'BNB',
  'BNB Smart Chain': 'BNB',
  'Polygon': 'MATIC',
  'Optimism': 'ETH',
  'Base': 'ETH',
};

/** 計算該資產實際可參與歸集的金額（扣掉該鏈 gas 預留，避免餘額歸零） */
function getSwapAmount(asset: { balance: string; chain: string; symbol: string }): string | null {
  const balance = parseFloat(asset.balance);
  if (balance <= 0) return null;

  const reserve = MIN_NATIVE_RESERVE_PER_CHAIN[asset.chain];
  const nativeSymbol = CHAIN_NATIVE_SYMBOL[asset.chain];
  const isNative = nativeSymbol && asset.symbol.toUpperCase() === nativeSymbol.toUpperCase();

  if (isNative && reserve) {
    const reserveNum = parseFloat(reserve);
    const remaining = balance - reserveNum;
    if (remaining <= 0.001) return null; // 扣完預留後不足 0.001 則不參與歸集
    return remaining.toFixed(10);
  }

  return asset.balance;
}

// helper for USD prices via CoinGecko (fallback with no API key)
// 支援鏈上常見代幣，便於後續擴充
const SYMBOL_TO_ID: Record<string, string> = {
  ETH: 'ethereum',
  WETH: 'weth',
  USDT: 'tether',
  USDC: 'usd-coin',
  DAI: 'dai',
  BNB: 'binancecoin',
  MATIC: 'matic-network',
  ARB: 'arbitrum',
  CAKE: 'pancakeswap-token',
  UNI: 'uniswap',
  LINK: 'chainlink',
  AAVE: 'aave',
  CRV: 'curve-dao-token',
  MKR: 'maker',
  SUSHI: 'sushi',
  COMP: 'compound-governance-token',
  WBTC: 'wrapped-bitcoin',
  BTC: 'bitcoin',
  BUSD: 'binance-usd',
  FRAX: 'frax',
  TUSD: 'true-usd',
  USDP: 'paxos-standard',
  LUSD: 'lusd',
};

/** 當 CoinGecko 無回傳或限流時使用的 fallback 價格（僅常見代幣），避免報價顯示 $0 或錯誤數量 */
const FALLBACK_USD_PRICE: Record<string, number> = {
  ETH: 3500,
  WETH: 3500,
  USDT: 1,
  USDC: 1,
  DAI: 1,
  BNB: 600,
  MATIC: 0.5,
  ARB: 0.8,
  CAKE: 1.4,
  UNI: 10,
  LINK: 15,
  WBTC: 97000,
  BTC: 97000,
  BUSD: 1,
  FRAX: 1,
  TUSD: 1,
  LUSD: 1,
};

async function fetchUsdPrice(symbol: string): Promise<number> {
  const upper = symbol.toUpperCase();
  const id = SYMBOL_TO_ID[upper];
  if (id) {
    try {
      const resp = await fetch(
        `https://api.coingecko.com/api/v3/simple/price?ids=${id}&vs_currencies=usd`
      );
      if (resp.ok) {
        const json = await resp.json();
        const price = json[id]?.usd;
        if (typeof price === 'number' && price > 0) return price;
      }
    } catch (e) {
      console.error('Failed to fetch USD price for', symbol, e);
    }
  }
  const fallback = FALLBACK_USD_PRICE[upper];
  return typeof fallback === 'number' ? fallback : 0;
}

/** 取得用於計算的來源單價：優先 CoinGecko，否則用資產已有 usdValue/balance 推算 */
function getSourcePriceUsd(asset: Asset, fetchedPrice: number): number {
  if (fetchedPrice > 0) return fetchedPrice;
  const bal = parseFloat(asset.balance);
  const usd = typeof asset.usdValue === 'number' ? asset.usdValue : 0;
  if (bal > 0 && usd > 0) return usd / bal;
  return 0;
}

export async function getAggregationQuote(
  assets: Asset[],
  targetChain: string,
  targetToken: string
): Promise<AggregationResult> {
  const apiKey = process.env.OKX_API_KEY;
  const secretKey = process.env.OKX_SECRET_KEY;
  const passphrase = process.env.OKX_PASSPHRASE;

  if (!apiKey || !secretKey || !passphrase) {
    throw new Error('OKX API credentials not configured');
  }

  const quotes: Quote[] = [];
  const quoteAssets: QuoteAsset[] = [];
  let totalExpected = 0;
  let totalGas = 0;
  let totalExpectedUsd = 0; // track USD value of token output

  // Filter out target token assets and small balances；可歸集金額會在下述 getSwapAmount 中扣掉 gas 預留
  const assetsToSwap = assets.filter(asset =>
    asset.symbol !== targetToken && parseFloat(asset.balance) > 0.001
  );

  for (const asset of assetsToSwap) {
    const swapAmount = getSwapAmount(asset);
    if (!swapAmount || parseFloat(swapAmount) <= 0.001) continue; // 扣完 gas 預留後不足則跳過

    await AggregationSecurity.addHumanDelay(200, 800);

    const fromChainIndex = CHAIN_NAME_TO_INDEX[asset.chain] || '1';
    try {
      const toChainIndex = targetChain;
      if (asset.address && !AggregationSecurity.isSafeContract(asset.address)) {
        console.warn(`Skipping unsafe contract: ${asset.address}`);
        continue;
      }

      const fromTokenAddress = asset.address?.startsWith('0x') ? asset.address : '0x0000000000000000000000000000000000000000';
      const toTokenAddress = getToTokenAddressForChain(toChainIndex, targetToken);

      const fromDecimals = getDecimalsForSymbol(asset.symbol);
      const amountMinimalUnits = amountToMinimalUnits(swapAmount, fromDecimals);

      const quote = await getOKXSwapQuote(
        fromTokenAddress,
        toTokenAddress,
        amountMinimalUnits,
        fromChainIndex,
        toChainIndex,
        apiKey,
        secretKey,
        passphrase
      );

      if (quote && quote.code === '0' && quote.data.length > 0) {
        const swapData = quote.data[0];
        const toTokenDecimals = swapData.toToken?.decimal != null
          ? parseInt(String(swapData.toToken.decimal), 10) : 18;
        const toTokenAmount = swapData.toTokenAmount || '0';
        const rawOutput = parseFloat(toTokenAmount) / Math.pow(10, toTokenDecimals);
        const priceUsdTarget = await fetchUsdPrice(targetToken);
        const expectedUsdFromApi = rawOutput * priceUsdTarget;
        const sourceUsd = typeof asset.usdValue === 'number' ? asset.usdValue : 0;

        // 合理性檢查：若 API 回傳的預期 USD 與資產價值嚴重不符（例如 CAKE 顯示成數千美元），改用 mock 計算
        const ratio = sourceUsd > 0 ? expectedUsdFromApi / sourceUsd : 0;
        const useApiQuote = ratio >= 0.01 && ratio <= 100;

        let expectedOutput: number;
        let expectedUsd: number;
        let gasFee: number;

        const gasWei = swapData.estimateGasFee || swapData.estimatedGas || '0';
        if (useApiQuote) {
          expectedOutput = rawOutput;
          expectedUsd = expectedUsdFromApi;
          gasFee = parseFloat(gasWei) * 1e-18;
        } else {
          const sourcePriceUsd = getSourcePriceUsd(asset, await fetchUsdPrice(asset.symbol));
          const targetPriceUsd = await fetchUsdPrice(targetToken);
          const targetPrice = targetPriceUsd > 0 ? targetPriceUsd : (FALLBACK_USD_PRICE[targetToken.toUpperCase()] ?? 1);
          const sourceAmount = parseFloat(swapAmount);
          // 一律用 USD 換算成目標代幣數量，禁止用 sourceAmount 當成目標數量（不同代幣單位不同）
          let expectedUsdRaw = sourceAmount * sourcePriceUsd * 0.98;
          if (expectedUsdRaw <= 0 && typeof asset.usdValue === 'number' && asset.usdValue > 0)
            expectedUsdRaw = asset.usdValue * 0.98;
          expectedOutput = targetPrice > 0 ? expectedUsdRaw / targetPrice : 0;
          expectedUsd = expectedOutput * targetPrice;
          gasFee = 0.01;
        }

        quotes.push({
          fromToken: asset.symbol,
          toToken: targetToken,
          amount: swapAmount,
          expectedOutput: expectedOutput.toString(),
          expectedUsd,
          gasFee: gasFee.toString(),
          estimatedTime: '30秒',
          chainId: fromChainIndex,
        });
        quoteAssets.push({ chain: asset.chain, address: asset.address, symbol: asset.symbol, balance: asset.balance });

        totalExpected += expectedOutput;
        totalGas += gasFee;
        totalExpectedUsd += expectedUsd;
      } else {
        // Fallback to mock calculation when API fails or no data
        const sourcePriceUsd = getSourcePriceUsd(asset, await fetchUsdPrice(asset.symbol));
        const targetPriceUsd = await fetchUsdPrice(targetToken);
        const targetPrice = targetPriceUsd > 0 ? targetPriceUsd : (FALLBACK_USD_PRICE[targetToken.toUpperCase()] ?? 1);
        const sourceAmount = parseFloat(swapAmount);
        let expectedUsdRaw = sourceAmount * sourcePriceUsd * 0.98;
        if (expectedUsdRaw <= 0 && typeof asset.usdValue === 'number' && asset.usdValue > 0)
          expectedUsdRaw = asset.usdValue * 0.98;
        const mockOutput = targetPrice > 0 ? expectedUsdRaw / targetPrice : 0;
        const expectedUsd = mockOutput * targetPrice;
        const mockGas = 0.01;

        quotes.push({
          fromToken: asset.symbol,
          toToken: targetToken,
          amount: swapAmount,
          expectedOutput: mockOutput.toString(),
          expectedUsd,
          gasFee: mockGas.toString(),
          estimatedTime: '30秒',
          chainId: fromChainIndex,
        });
        quoteAssets.push({ chain: asset.chain, address: asset.address, symbol: asset.symbol, balance: asset.balance });

        totalExpected += mockOutput;
        totalGas += mockGas;
        totalExpectedUsd += expectedUsd;
      }
    } catch (error) {
      console.error(`Failed to get quote for ${asset.symbol}:`, error);
      const sourcePriceUsd = getSourcePriceUsd(asset, await fetchUsdPrice(asset.symbol));
      const targetPriceUsd = await fetchUsdPrice(targetToken);
      const targetPrice = targetPriceUsd > 0 ? targetPriceUsd : (FALLBACK_USD_PRICE[targetToken.toUpperCase()] ?? 1);
      const sourceAmount = parseFloat(swapAmount);
      let expectedUsdRaw = sourceAmount * sourcePriceUsd * 0.98;
      if (expectedUsdRaw <= 0 && typeof asset.usdValue === 'number' && asset.usdValue > 0)
        expectedUsdRaw = asset.usdValue * 0.98;
      const mockOutput = targetPrice > 0 ? expectedUsdRaw / targetPrice : 0;
      const expectedUsd = mockOutput * targetPrice;
      const mockGas = 0.01;

      quotes.push({
        fromToken: asset.symbol,
        toToken: targetToken,
        amount: swapAmount,
        expectedOutput: mockOutput.toString(),
        expectedUsd,
        gasFee: mockGas.toString(),
        estimatedTime: '30秒',
        chainId: fromChainIndex,
      });
      quoteAssets.push({ chain: asset.chain, address: asset.address, symbol: asset.symbol, balance: asset.balance });

      totalExpected += mockOutput;
      totalGas += mockGas;
      totalExpectedUsd += expectedUsd;
    }
  }

  const targetChainIdStr = String(targetChain);
  const hasNonTargetChain = assetsToSwap.some(
    a => (CHAIN_NAME_TO_INDEX[a.chain] || '') !== targetChainIdStr
  );

  return {
    quotes,
    quoteAssets,
    totalExpected,
    totalExpectedUsd,
    totalGas,
    gasReserveNote: '各鏈原生代幣已預留部分作為 gas 費，不會全部歸集以免餘額歸零。',
    aggregationScopeNote: hasNonTargetChain
      ? '跨鏈時將在來源鏈簽一筆交易，資產會直接到目標鏈的目標代幣（經由 OKX 跨鏈橋）。'
      : undefined,
  };
}

/** 依報價與資產列表，為每筆歸集建出可簽名交易（使用 OKX 聚合器最佳路徑） */
export interface BuiltTransaction {
  to: string;
  data: string;
  value: string;
  gasLimit: string;
  chainId: string;
  /** 該筆對應的來源描述，方便前端顯示 */
  label?: string;
}

export async function buildAggregationTransactions(
  quoteAssets: QuoteAsset[],
  quotes: Quote[],
  targetChainId: string,
  targetToken: string,
  userAddress: string
): Promise<BuiltTransaction[]> {
  const apiKey = process.env.OKX_API_KEY;
  const secretKey = process.env.OKX_SECRET_KEY;
  const passphrase = process.env.OKX_PASSPHRASE;

  if (!apiKey || !secretKey || !passphrase) {
    throw new Error('OKX API credentials not configured');
  }

  const transactions: BuiltTransaction[] = [];

  // 排序：非目標鏈的報價先執行（先簽 BSC 等「發送鏈」，再簽目標鏈 ARB），符合「發送鏈 → 接收鏈」的直覺
  const targetChainName = CHAIN_INDEX_TO_NAME[String(targetChainId)] ?? '';
  const sortedIndices = quotes
    .map((_, i) => i)
    .sort((a, b) => {
      const chainA = quoteAssets[a]?.chain ?? '';
      const chainB = quoteAssets[b]?.chain ?? '';
      const isTargetA = CHAIN_NAME_TO_INDEX[chainA] === String(targetChainId);
      const isTargetB = CHAIN_NAME_TO_INDEX[chainB] === String(targetChainId);
      if (isTargetA !== isTargetB) return isTargetA ? 1 : -1; // 非目標鏈在前
      return chainA.localeCompare(chainB);
    });

  for (const i of sortedIndices) {
    const quote = quotes[i];
    const asset = quoteAssets[i];
    if (!asset || !quote) continue;

    const chainIndex = CHAIN_NAME_TO_INDEX[asset.chain] || String(targetChainId);
    const isSameChain = chainIndex === String(targetChainId);

    // 跨鏈：目標為「目標鏈上的目標代幣」；同鏈：目標為該鏈上的目標代幣
    const toTokenAddressOnTarget = getToTokenAddressForChain(String(targetChainId), targetToken);
    const toTokenAddress = isSameChain
      ? getToTokenAddressForChain(chainIndex, targetToken)
      : toTokenAddressOnTarget;

    const fromTokenAddress = asset.address?.startsWith('0x') ? asset.address : NATIVE_TOKEN_ADDRESS;
    const decimals = getDecimalsForSymbol(asset.symbol);
    // 原生代幣：用 getSwapAmount 扣 gas 預留；其他代幣：全額 swap
    const swapAmount = getSwapAmount(asset);
    const quoteAmountNum = parseFloat(quote.amount);
    let amountStr =
      swapAmount && parseFloat(swapAmount) >= 0.001
        ? swapAmount
        : quoteAmountNum >= 0.001
          ? quote.amount
          : '0';
    const amountNum = parseFloat(amountStr);
    if (swapAmount && parseFloat(swapAmount) >= 0.01 && amountNum < 0.01) {
      // 可 swap 金額足夠但 quote 算出極小，強制用可 swap 金額
      amountStr = swapAmount;
    }
    const amountMinimal = amountToMinimalUnits(amountStr, decimals);
    if (amountMinimal === '0') continue;

    console.log('[buildAggregation]', {
      symbol: asset.symbol,
      balance: asset.balance,
      amountStr,
      amountMinimal: amountMinimal.length > 24 ? amountMinimal.slice(0, 24) + '...' : amountMinimal,
      decimals,
    });

    await AggregationSecurity.addHumanDelay(200, 600);

    if (isSameChain) {
      // 同鏈：先取得 swap，成功後才加 approve（避免 OKX 回傳錯誤金額時只簽 approve 沒 swap）
      const tx = await getOKXAggregatorSwap(
        chainIndex,
        fromTokenAddress,
        toTokenAddress,
        amountMinimal,
        userAddress,
        '2',
        apiKey,
        secretKey,
        passphrase
      );

      if (tx) {
        if (!isNativeTokenAddress(fromTokenAddress)) {
          const approveTx = await getOKXApproveTransaction(
            chainIndex,
            fromTokenAddress,
            amountMinimal,
            apiKey,
            secretKey,
            passphrase
          );
          if (!approveTx) {
            console.warn(`[buildAggregation] ${asset.symbol} approve 失敗或驗證未通過，跳過該資產（swap 需先授權）`);
            continue;
          }
          transactions.push({
            to: approveTx.to,
            data: approveTx.data,
            value: approveTx.value,
            gasLimit: approveTx.gas,
            chainId: chainIndex,
            label: `授權 ${asset.symbol}（本次數量）`,
          });
        }
        console.log(`[buildAggregation] 加入同鏈 swap 交易: ${asset.symbol} amountMinimal=${amountMinimal}, to=${tx.to?.slice(0, 14)}..., dataLen=${tx.data?.length}`);
        transactions.push({
          to: tx.to,
          data: tx.data,
          value: tx.value,
          gasLimit: tx.gas,
          chainId: chainIndex,
          label: `${asset.symbol} → ${targetToken} (${asset.chain})`,
        });
      } else {
        console.warn(`[buildAggregation] OKX swap 失敗或回傳金額不符，跳過: ${asset.symbol}`);
      }
    } else {
      // 跨鏈：依 OKX 文檔先 quote 取 bridgeId，再 build-tx（文檔：web3.okx.com dex-use-crosschain-quick-start）
      const slippageCrossChain = '0.025';
      const quoteRes = await getOKXCrossChainQuote(
        chainIndex,
        String(targetChainId),
        fromTokenAddress,
        toTokenAddress,
        amountMinimal,
        slippageCrossChain,
        apiKey,
        secretKey,
        passphrase
      );
      const bridgeId = quoteRes?.bridgeId;
      if (bridgeId != null) {
        console.log(`[buildAggregation] cross-chain quote OK, bridgeId=${bridgeId}, 將傳入 build-tx`);
      } else if (quoteRes === null) {
        console.warn('[buildAggregation] cross-chain quote 失敗，仍嘗試 build-tx（不帶 bridgeId）');
      }

      let tx = await getOKXCrossChainBuildTx(
        chainIndex,
        String(targetChainId),
        fromTokenAddress,
        toTokenAddress,
        amountMinimal,
        userAddress,
        slippageCrossChain,
        apiKey,
        secretKey,
        passphrase,
        bridgeId
      );

      let txLabel = `${asset.symbol} → ${targetToken} (${asset.chain} → 目標鏈)`;
      if (!tx) {
        const nativeToAddress = getToTokenAddressForChain(
          chainIndex,
          CHAIN_NATIVE_SYMBOL[asset.chain] || 'ETH'
        );
        tx = await getOKXAggregatorSwap(
          chainIndex,
          fromTokenAddress,
          nativeToAddress,
          amountMinimal,
          userAddress,
          '2',
          apiKey,
          secretKey,
          passphrase
        );
        txLabel = `${asset.symbol} → ${CHAIN_NATIVE_SYMBOL[asset.chain] || 'Native'} (${asset.chain})（跨鏈暫不可用，改為該鏈原生幣）`;
      }

      if (tx) {
        if (!isNativeTokenAddress(fromTokenAddress)) {
          const approveTx = await getOKXApproveTransaction(
            chainIndex,
            fromTokenAddress,
            amountMinimal,
            apiKey,
            secretKey,
            passphrase
          );
          if (!approveTx) {
            console.warn(`[buildAggregation] ${asset.symbol} approve 失敗或驗證未通過，跳過該資產（swap 需先授權）`);
            continue;
          }
          transactions.push({
            to: approveTx.to,
            data: approveTx.data,
            value: approveTx.value,
            gasLimit: approveTx.gas,
            chainId: chainIndex,
            label: `授權 ${asset.symbol}（本次數量）`,
          });
        }
        console.log(`[buildAggregation] 加入交易(跨鏈 fallback 同鏈): ${asset.symbol} amountMinimal=${amountMinimal}, label=${txLabel}, to=${tx.to?.slice(0, 14)}..., dataLen=${tx.data?.length}`);
        transactions.push({
          to: tx.to,
          data: tx.data,
          value: tx.value,
          gasLimit: tx.gas,
          chainId: chainIndex,
          label: txLabel,
        });
      } else {
        console.warn(`[buildAggregation] 跨鏈與同鏈 swap 均失敗: ${asset.symbol} on ${asset.chain}`);
      }
    }
  }

  return transactions;
}