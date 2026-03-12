import { Router, type Request, type Response } from 'express';
import type { BalanceResult } from '../types.js';
import { createOKXAggregator } from '../services/aggregator/okxAggregator.js';
import { OKXNetworkError } from '../services/okx/fetchBalance.js';
import { getCachedBalance, setCachedBalance } from '../cache.js';
import { isValidAddress } from '../utils/address.js';

/** 只保留有價值（U 價 > 0）的鏈，並依此重算 totalUsd */
function onlyChainsWithValue(result: BalanceResult): BalanceResult {
  const chains = result.chains.filter((c) => (c.usdValue ?? 0) > 0);
  const totalUsd = chains.reduce((sum, c) => sum + (c.usdValue ?? 0), 0);
  const defiUsd = result.defiProtocols?.reduce((sum, p) => sum + p.usdValue, 0) ?? 0;
  return { ...result, chains, totalUsd, totalNetWorthUsd: totalUsd + defiUsd };
}

const router = Router();
const aggregator = createOKXAggregator(process.env);

router.get('/balance', async (req: Request, res: Response) => {
  const address = (req.query.address as string)?.trim();
  if (!address) {
    res.status(400).json({ error: 'Missing address query parameter' });
    return;
  }
  if (!isValidAddress(address)) {
    res.status(400).json({ error: 'Invalid wallet address format' });
    return;
  }

  if (!aggregator) {
    res.status(503).json({
      error: 'OKX API not configured. Set OKX_API_KEY, OKX_SECRET_KEY, OKX_PASSPHRASE in .env',
    });
    return;
  }

  const cached = getCachedBalance(address);
  if (cached) {
    res.json(onlyChainsWithValue(cached));
    return;
  }

  try {
    const result = await aggregator.getAggregatedBalance(address);
    if (!result) {
      res.status(400).json({ error: 'Unsupported address type or no data' });
      return;
    }
    const filtered = onlyChainsWithValue(result);
    setCachedBalance(address, filtered);
    res.json(filtered);
  } catch (err) {
    const msg = err instanceof OKXNetworkError ? err.message : 'Failed to fetch balance';
    const code = err instanceof OKXNetworkError ? 503 : 500;
    console.error('Balance fetch error:', err);
    res.status(code).json({ error: msg });
  }
});

router.post('/balance', async (req: Request, res: Response) => {
  const address = (req.body?.address as string)?.trim();
  if (!address) {
    res.status(400).json({ error: 'Missing address in body' });
    return;
  }
  if (!isValidAddress(address)) {
    res.status(400).json({ error: 'Invalid wallet address format' });
    return;
  }

  if (!aggregator) {
    res.status(503).json({
      error: 'OKX API not configured. Set OKX_API_KEY, OKX_SECRET_KEY, OKX_PASSPHRASE in .env',
    });
    return;
  }

  const cached = getCachedBalance(address);
  if (cached) {
    res.json(onlyChainsWithValue(cached));
    return;
  }

  try {
    const result = await aggregator.getAggregatedBalance(address);
    if (!result) {
      res.status(400).json({ error: 'Unsupported address type or no data' });
      return;
    }
    const filtered = onlyChainsWithValue(result);
    setCachedBalance(address, filtered);
    res.json(filtered);
  } catch (err) {
    const msg = err instanceof OKXNetworkError ? err.message : 'Failed to fetch balance';
    const code = err instanceof OKXNetworkError ? 503 : 500;
    console.error('Balance fetch error:', err);
    res.status(code).json({ error: msg });
  }
});

const BATCH_MAX = 100;
const BATCH_CONCURRENCY = 1;
const BATCH_CHUNK_DELAY_MS = 1000;

function parseAddressList(raw: string | string[] | undefined): string[] {
  if (Array.isArray(raw)) {
    return raw.flatMap((s) => String(s).split(/[\s,\n]+/)).map((s) => s.trim()).filter(Boolean);
  }
  if (typeof raw === 'string') {
    return raw.split(/[\s,\n]+/).map((s) => s.trim()).filter(Boolean);
  }
  return [];
}

router.post('/balance/batch', async (req: Request, res: Response) => {
  const raw = req.body?.addresses ?? req.body?.address;
  const parsed = parseAddressList(raw);
  const unique = [...new Set(parsed)];
  const valid = unique.filter((a) => isValidAddress(a));
  if (valid.length === 0) {
    res.status(400).json({ error: 'No valid addresses (use comma or newline separated, EVM 0x... format)' });
    return;
  }
  const addresses = valid.slice(0, BATCH_MAX);
  if (unique.length > BATCH_MAX) {
    // still process first 100 valid
  }

  if (!aggregator) {
    res.status(503).json({
      error: 'OKX API not configured. Set OKX_API_KEY, OKX_SECRET_KEY, OKX_PASSPHRASE in .env',
    });
    return;
  }

  const results: BalanceResult[] = [];
  const concurrency = BATCH_CONCURRENCY;
  for (let i = 0; i < addresses.length; i += concurrency) {
    if (i > 0) {
      await new Promise((r) => setTimeout(r, BATCH_CHUNK_DELAY_MS));
    }
    const chunk = addresses.slice(i, i + concurrency);
    const chunkResults = await Promise.all(
      chunk.map(async (address) => {
        const cached = getCachedBalance(address);
        if (cached) return onlyChainsWithValue(cached);
        try {
          const result = await aggregator.getAggregatedBalance(address);
          if (result) {
            const filtered = onlyChainsWithValue(result);
            setCachedBalance(address, filtered);
            return filtered;
          }
        } catch (err) {
          console.error('Batch balance fetch error for', address, err);
        }
        return { address, chains: [], totalUsd: 0 } as BalanceResult;
      })
    );
    results.push(...chunkResults);
  }

  const totalUsd = results.reduce((sum, r) => sum + (r.totalNetWorthUsd ?? r.totalUsd ?? 0), 0);
  res.json({ results, totalUsd });
});

export default router;
