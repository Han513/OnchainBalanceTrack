import type { BalanceResult } from './types.js';

const TTL_MS = 60_000; // 60 seconds
const cache = new Map<string, { result: BalanceResult; expires: number }>();

export function getCachedBalance(address: string): BalanceResult | undefined {
  const key = address.trim().toLowerCase();
  const entry = cache.get(key);
  if (!entry || Date.now() > entry.expires) {
    if (entry) cache.delete(key);
    return undefined;
  }
  return entry.result;
}

export function setCachedBalance(address: string, result: BalanceResult): void {
  const key = address.trim().toLowerCase();
  cache.set(key, { result, expires: Date.now() + TTL_MS });
}
