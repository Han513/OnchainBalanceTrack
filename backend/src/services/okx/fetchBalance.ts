import type { BalanceResult, ChainBalance, TokenBalance } from '../../types.js';

/** 連線逾時／網路不可達時拋出，供上游回傳明確錯誤訊息 */
export class OKXNetworkError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'OKXNetworkError';
  }
}
import { signRequest } from './sign.js';
import type { OKXBalanceResponse, OKXTotalValueResponse, OKXTokenAsset } from './types.js';
import {
  OKX_CHAIN_TO_META,
  OKX_CHAIN_INDICES,
  NATIVE_SYMBOLS,
} from './chainMap.js';

const BASE_URL = 'https://web3.okx.com';

function isEvmAddress(addr: string): boolean {
  return /^0x[a-fA-F0-9]{40}$/.test(addr.trim());
}

/** 將 OKX tokenAssets 轉成我們的 BalanceResult（v5 / v6 共用） */
function mapTokenAssetsToResult(
  trimmed: string,
  tokenAssets: OKXTokenAsset[]
): BalanceResult {
  const byChain = new Map<string, { native: OKXTokenAsset | null; tokens: OKXTokenAsset[] }>();

  for (const asset of tokenAssets) {
    const idx = asset.chainIndex;
    const meta = OKX_CHAIN_TO_META[idx];
    if (!meta) continue;

    if (!byChain.has(idx)) {
      byChain.set(idx, { native: null, tokens: [] });
    }
    const entry = byChain.get(idx)!;

    const contractAddr = asset.tokenContractAddress ?? asset.tokenAddress ?? '';
    if (!contractAddr || contractAddr.trim() === '') {
      entry.native = asset;
    } else {
      entry.tokens.push(asset);
    }
  }

  const chains: ChainBalance[] = [];
  let totalUsd = 0;

  for (const [chainIndex, entry] of byChain) {
    const meta = OKX_CHAIN_TO_META[chainIndex];
    if (!meta) continue;

    const nativeSymbol = NATIVE_SYMBOLS[chainIndex] ?? 'ETH';
    const nativeDecimals = chainIndex === '501' ? 9 : 18;
    let nativeBalance = '0';
    let chainUsd = 0;

    if (entry.native) {
      nativeBalance = entry.native.balance;
      const p = parseFloat(entry.native.tokenPrice) || 0;
      chainUsd += parseFloat(entry.native.balance) * p;
    }

    const tokens: TokenBalance[] = entry.tokens.map((t) => {
      const balance = t.balance;
      const price = parseFloat(t.tokenPrice) || 0;
      const usdValue = parseFloat(balance) * price;
      chainUsd += usdValue;
      return {
        symbol: t.symbol,
        contractAddress: (t.tokenContractAddress ?? t.tokenAddress) || undefined,
        balance,
        decimals: 18,
        usdValue,
      };
    });

    totalUsd += chainUsd;
    chains.push({
      chainId: meta.chainId,
      name: meta.name,
      nativeBalance,
      nativeSymbol,
      nativeDecimals,
      tokens,
      usdValue: chainUsd,
      icon: meta.icon,
    });
  }

  chains.sort((a, b) => (b.usdValue ?? 0) - (a.usdValue ?? 0));

  return {
    address: trimmed,
    totalUsd,
    chains,
  };
}

const OKX_RETRY_MAX = 3;
const OKX_RETRY_BASE_MS = 1000;

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** 判斷是否為連線逾時／網路不可達，給予明確提示 */
function isConnectTimeout(err: unknown): boolean {
  const c = err && typeof err === 'object' && 'cause' in err ? (err as { cause?: unknown }).cause : err;
  if (c && typeof c === 'object' && 'code' in c) {
    const code = (c as { code?: string }).code;
    return code === 'UND_ERR_CONNECT_TIMEOUT' || code === 'ECONNREFUSED' || code === 'ETIMEDOUT';
  }
  return false;
}

/** 呼叫 OKX 餘額 API（指定 v5 或 v6 path），429 時重試並指數退避，回傳 null 表示失敗 */
async function fetchOKXBalanceWithPath(
  address: string,
  apiKey: string,
  secretKey: string,
  passphrase: string,
  requestPath: string
): Promise<BalanceResult | null> {
  let lastErrorWasNetwork = false;
  for (let attempt = 0; attempt < OKX_RETRY_MAX; attempt++) {
    try {
      lastErrorWasNetwork = false;
      const { sign, timestamp } = signRequest('GET', requestPath, '', secretKey);
      const url = BASE_URL + requestPath;
      const res = await fetch(url, {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
          'OK-ACCESS-KEY': apiKey,
          'OK-ACCESS-SIGN': sign,
          'OK-ACCESS-TIMESTAMP': timestamp,
          'OK-ACCESS-PASSPHRASE': passphrase,
        },
        signal: AbortSignal.timeout(30_000),
      });
    if (res.status === 429) {
      const waitMs = OKX_RETRY_BASE_MS * Math.pow(2, attempt);
      console.warn('OKX rate limit (429), retry after', waitMs, 'ms, attempt', attempt + 1);
      await sleep(waitMs);
      continue;
    }

    if (!res.ok) {
      console.warn('OKX Balance API HTTP error:', res.status, requestPath.slice(0, 50));
      return null;
    }

    const balanceData = (await res.json()) as OKXBalanceResponse;
    if (balanceData.code !== '0' || !balanceData.data?.length) {
      return null;
    }

    const tokenAssets = balanceData.data[0]?.tokenAssets ?? [];
    return mapTokenAssetsToResult(address.trim(), tokenAssets);
    } catch (err) {
      if (isConnectTimeout(err)) {
        lastErrorWasNetwork = true;
        console.warn(
          '[OKX] 連線逾時，無法連到 web3.okx.com。請檢查：1) 網路是否可訪問 OKX  2) 若在限制地區請使用 VPN',
          'attempt:', attempt + 1
        );
        if (attempt < OKX_RETRY_MAX - 1) await sleep(OKX_RETRY_BASE_MS * Math.pow(2, attempt));
        continue;
      }
      throw err;
    }
  }
  if (lastErrorWasNetwork) {
    console.warn('[OKX] 餘額 API 連線失敗，已重試', OKX_RETRY_MAX, '次');
    throw new OKXNetworkError(
      '無法連到 OKX API (web3.okx.com)。請檢查：1) 網路是否暢通  2) 若在限制地區請使用 VPN'
    );
  }
  return null;
}

/**
 * 優先使用 OKX v5 帳戶明細 API，自動取得該地址「所有代幣」餘額與報價，無需手動維護代幣列表。
 * 文檔：GET /api/v5/balance/all-token-balances-by-address
 * 若 v5 失敗則 fallback 到 v6。
 */
export async function fetchOKXBalance(
  address: string,
  apiKey: string,
  secretKey: string,
  passphrase: string
): Promise<BalanceResult | null> {
  const trimmed = address.trim();
  if (!isEvmAddress(trimmed)) {
    return null;
  }

  const chainsParam = OKX_CHAIN_INDICES.slice(0, 50).join(',');
  const query = `address=${encodeURIComponent(trimmed)}&chains=${chainsParam}`;

  // 官方文檔：v5 路徑為 wallet/asset，不是 balance
  const v5Path = `/api/v5/wallet/asset/all-token-balances-by-address?${query}`;
  const result = await fetchOKXBalanceWithPath(trimmed, apiKey, secretKey, passphrase, v5Path);
  if (result != null) {
    return result;
  }

  const v6Path = `/api/v6/dex/balance/all-token-balances-by-address?${query}`;
  return fetchOKXBalanceWithPath(trimmed, apiKey, secretKey, passphrase, v6Path);
}

/** 可選：單獨拉總價值（與 all-token-balances 二選一或並用） */
export async function fetchOKXTotalValue(
  address: string,
  apiKey: string,
  secretKey: string,
  passphrase: string,
  chainsParam: string
): Promise<string | null> {
  const requestPath = `/api/v6/dex/balance/total-value-by-address?address=${encodeURIComponent(address)}&chains=${chainsParam}&assetType=0`;
  const { sign, timestamp } = signRequest('GET', requestPath, '', secretKey);
  const res = await fetch(BASE_URL + requestPath, {
    method: 'GET',
    headers: {
      'OK-ACCESS-KEY': apiKey,
      'OK-ACCESS-SIGN': sign,
      'OK-ACCESS-TIMESTAMP': timestamp,
      'OK-ACCESS-PASSPHRASE': passphrase,
    },
    signal: AbortSignal.timeout(15_000),
  });
  if (!res.ok) return null;
  const json = (await res.json()) as OKXTotalValueResponse;
  if (json.code !== '0' || !json.data?.[0]) return null;
  return json.data[0].totalValue ?? null;
}

export async function fetchOKXDeFiPositions(
  address: string,
  apiKey: string,
  secretKey: string,
  passphrase: string,
  chainIds: string[]
): Promise<import('../../types.js').DeFiProtocol[] | null> {
  const requestPath = '/api/v5/defi/user/asset/platform/list';
  const body = JSON.stringify({
    walletAddressList: chainIds.map(chainId => ({
      chainId,
      walletAddress: address
    }))
  });

  for (let attempt = 0; attempt < OKX_RETRY_MAX; attempt++) {
    const { sign, timestamp } = signRequest('POST', requestPath, body, secretKey);
    const res = await fetch(BASE_URL + requestPath, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'OK-ACCESS-KEY': apiKey,
        'OK-ACCESS-SIGN': sign,
        'OK-ACCESS-TIMESTAMP': timestamp,
        'OK-ACCESS-PASSPHRASE': passphrase,
      },
      signal: AbortSignal.timeout(30_000),
      body
    });

    if (res.status === 429) {
      const waitMs = OKX_RETRY_BASE_MS * Math.pow(2, attempt);
      console.warn('OKX DeFi API limit (429), retry after', waitMs, 'ms, attempt', attempt + 1);
      await sleep(waitMs);
      continue;
    }

    if (!res.ok) {
      console.warn('OKX DeFi API error:', res.status);
      return null;
    }

    const json = (await res.json()) as import('./types.js').OKXDeFiPositionResponse;
    if (String(json.code) !== '0' || !json.data) return null;

    const platforms = json.data.walletIdPlatformList?.[0]?.platformList ?? [];
    return platforms.map(p => {
      const chains = (p.networkBalanceVoList ?? []).map(n => Number(n.chainId)).filter(n => !isNaN(n));
      return {
        name: p.platformName,
        logo: p.platformLogo,
        usdValue: parseFloat(p.currencyAmount) || 0,
        url: p.platformUrl,
        chains,
      };
    }).sort((a, b) => b.usdValue - a.usdValue);
  }
  return null;
}
