import type { BalanceResult, DeFiProtocol } from '../../types.js';
import type { AggregatorAdapter } from './types.js';
import { getAddressType } from '../../utils/address.js';
import { fetchOKXBalance, fetchOKXDeFiPositions } from '../okx/fetchBalance.js';

/**
 * 僅使用 OKX：資產與幣價皆由 OKX API 取得（v5 all-token-balances-by-address）。
 * 需配置 OKX_API_KEY、OKX_SECRET_KEY、OKX_PASSPHRASE。
 * 僅支援 EVM 地址。
 */
export function createOKXAggregator(env: NodeJS.ProcessEnv): AggregatorAdapter | null {
  const apiKey = env.OKX_API_KEY;
  const secretKey = env.OKX_SECRET_KEY;
  const passphrase = env.OKX_PASSPHRASE;
  if (!apiKey || !secretKey || !passphrase) return null;

  return {
    async getAggregatedBalance(address: string): Promise<BalanceResult | null> {
      const trimmed = address.trim();
      if (getAddressType(trimmed) !== 'evm') return null;

      const okxResult = await fetchOKXBalance(trimmed, apiKey, secretKey, passphrase);
      if (!okxResult || okxResult.chains.length === 0) return null;

      const totalUsd = okxResult.chains.reduce((sum, c) => sum + (c.usdValue ?? 0), 0);
      
      let defiProtocols: DeFiProtocol[] | undefined;
      let totalNetWorthUsd = totalUsd;

      try {
        // Collect chain IDs from okxResult to pass to DeFi API
        const chainIds = Array.from(new Set(okxResult.chains.map(c => String(c.chainId))));
        if (chainIds.length > 0) {
          const defiPositions = await fetchOKXDeFiPositions(trimmed, apiKey, secretKey, passphrase, chainIds.slice(0, 50));
          if (defiPositions && defiPositions.length > 0) {
            defiProtocols = defiPositions;
            const totalDeFiUsd = defiProtocols.reduce((sum, p) => sum + p.usdValue, 0);
            totalNetWorthUsd += totalDeFiUsd;
          }
        }
      } catch (err) {
        console.warn('Failed to fetch DeFi positions for', trimmed, err);
      }

      return {
        address: trimmed,
        totalUsd,
        totalNetWorthUsd,
        chains: okxResult.chains,
        defiProtocols,
      };
    },
  };
}
