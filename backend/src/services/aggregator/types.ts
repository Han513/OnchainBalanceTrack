import type { BalanceResult } from '../../types.js';

export interface AggregatorAdapter {
  getAggregatedBalance(address: string): Promise<BalanceResult | null>;
}
