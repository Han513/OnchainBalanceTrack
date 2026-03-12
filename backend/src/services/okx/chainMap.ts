/** OKX chainIndex (string) -> 我們使用的 chainId、名稱、icon */
export const OKX_CHAIN_TO_META: Record<string, { chainId: number | string; name: string; icon?: string }> = {
  '1': { chainId: 1, name: 'Ethereum', icon: 'ethereum' },
  '56': { chainId: 56, name: 'BNB Smart Chain', icon: 'bsc' },
  '137': { chainId: 137, name: 'Polygon', icon: 'polygon' },
  '42161': { chainId: 42161, name: 'Arbitrum One', icon: 'arbitrum' },
  '10': { chainId: 10, name: 'Optimism', icon: 'optimism' },
  '8453': { chainId: 8453, name: 'Base', icon: 'base' },
  '43114': { chainId: 43114, name: 'Avalanche C-Chain', icon: 'avalanche' },
  '59144': { chainId: 59144, name: 'Linea', icon: 'linea' },
  '324': { chainId: 324, name: 'zkSync Era', icon: 'zksync' },
  '534352': { chainId: 534352, name: 'Scroll', icon: 'scroll' },
  '5000': { chainId: 5000, name: 'Mantle', icon: 'mantle' },
  '250': { chainId: 250, name: 'Fantom', icon: 'fantom' },
  '81457': { chainId: 81457, name: 'Blast', icon: 'blast' },
  '25': { chainId: 25, name: 'Cronos', icon: 'cronos' },
  '501': { chainId: 'solana', name: 'Solana', icon: 'solana' },
};

/** 我們請求 OKX 時傳的 chains 參數（支援的 chainIndex 列表，最多 50） */
export const OKX_CHAIN_INDICES = Object.keys(OKX_CHAIN_TO_META).filter((k) => k !== '501');

/** 原生幣 symbol -> 該鏈 native 符號（OKX 可能返回 ETH，我們保留） */
export const NATIVE_SYMBOLS: Record<string, string> = {
  '1': 'ETH',
  '56': 'BNB',
  '137': 'MATIC',
  '42161': 'ETH',
  '10': 'ETH',
  '8453': 'ETH',
  '43114': 'AVAX',
  '59144': 'ETH',
  '324': 'ETH',
  '534352': 'ETH',
  '5000': 'MNT',
  '250': 'FTM',
  '81457': 'ETH',
  '25': 'CRO',
  '501': 'SOL',
};
