import { useState, useCallback } from 'react';
import { fetchBalance, fetchBalanceBatch } from '../api/client';
import type { BalanceResult, BatchBalanceResponse } from '../api/types';

export function useWalletBalance() {
  const [data, setData] = useState<BalanceResult | null>(null);
  const [batchData, setBatchData] = useState<BatchBalanceResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lastAddress, setLastAddress] = useState<string | null>(null);
  const [lastUpdated, setLastUpdated] = useState<Date | undefined>(undefined);

  const doFetch = useCallback(async (address: string, clearData = true) => {
    setLoading(true);
    setError(null);
    if (clearData) setData(null);
    setBatchData(null);
    try {
      const result = await fetchBalance(address);
      setData(result);
      setBatchData(null);
      setLastUpdated(new Date());
      setLastAddress(address);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to fetch balance');
    } finally {
      setLoading(false);
    }
  }, []);

  const query = useCallback((address: string) => doFetch(address, true), [doFetch]);

  const queryBatch = useCallback(async (addresses: string[]) => {
    if (addresses.length === 0) return;
    if (addresses.length === 1) {
      query(addresses[0]);
      return;
    }
    setLoading(true);
    setError(null);
    setData(null);
    setBatchData(null);
    try {
      const result = await fetchBalanceBatch(addresses);
      setBatchData(result);
      setData(null);
      setLastUpdated(new Date());
      setLastAddress(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to fetch balance');
    } finally {
      setLoading(false);
    }
  }, [query]);

  const refresh = useCallback(() => {
    if (lastAddress) doFetch(lastAddress, false);
    // batch 不支援一鍵 refresh，可依需求再補
  }, [lastAddress, doFetch]);

  return { data, batchData, loading, error, query, queryBatch, refresh, lastUpdated };
}
