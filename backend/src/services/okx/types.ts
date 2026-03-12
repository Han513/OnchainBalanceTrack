/** OKX all-token-balances-by-address 單一資產項（v5 用 tokenAddress，v6 用 tokenContractAddress） */
export interface OKXTokenAsset {
  chainIndex: string;
  tokenContractAddress?: string;
  tokenAddress?: string;
  address: string;
  symbol: string;
  balance: string;
  rawBalance: string;
  tokenPrice: string;
  isRiskToken: boolean;
}

/** OKX API 通用 data 結構 */
export interface OKXBalanceResponse {
  code: string;
  msg: string;
  data?: Array<{ tokenAssets: OKXTokenAsset[] }>;
}

export interface OKXTotalValueResponse {
  code: string;
  msg: string;
  data?: Array<{ totalValue: string }>;
}

export interface OKXDeFiPositionResponse {
  code: string | number;
  msg: string;
  data?: {
    walletIdPlatformList?: Array<{
      platformList?: Array<{
        platformName: string;
        platformLogo: string;
        platformUrl: string;
        currencyAmount: string;
        networkBalanceVoList?: Array<{
          chainId: number | string;
          currencyAmount: string;
        }>;
      }>;
    }>;
  };
}
