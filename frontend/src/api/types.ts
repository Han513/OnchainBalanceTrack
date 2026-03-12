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
  totalNetWorthUsd?: number;
  chains: ChainBalance[];
  defiProtocols?: DeFiProtocol[];
}

export interface BatchBalanceResponse {
  results: BalanceResult[];
  totalUsd: number;
}
