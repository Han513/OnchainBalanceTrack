export interface TokenBalance {
  symbol: string;
  name?: string;
  contractAddress?: string;
  balance: string;
  decimals: number;
  usdValue?: number;
}

export interface ChainBalance {
  chainId: number | string;
  name: string;
  nativeBalance: string;
  nativeSymbol: string;
  nativeDecimals: number;
  tokens: TokenBalance[];
  usdValue?: number;
  /** Frontend chain logo key (e.g. ethereum, bsc). */
  icon?: string;
}

export interface DeFiProtocol {
  name: string;
  logo: string;
  usdValue: number;
  url?: string;
  chains: number[];
}

export interface BalanceResult {
  address: string;
  totalUsd?: number;
  totalNetWorthUsd?: number; // token usd + defi usd
  chains: ChainBalance[];
  defiProtocols?: DeFiProtocol[];
}

export type AddressType = 'evm' | 'solana' | 'unknown';
