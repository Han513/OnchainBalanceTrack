import express from 'express';
import { getAggregationQuote, buildAggregationTransactions, getOKXCrossChainStatus } from '../services/aggregation/aggregationService.js';
import { AggregationSecurity } from '../services/aggregation/security.js';

const router = express.Router();

// 查詢跨鏈狀態（依源鏈 txHash）
router.get('/cross-chain-status', async (req, res) => {
  try {
    const { hash, chainId } = req.query;
    if (!hash || typeof hash !== 'string') {
      return res.status(400).json({ error: '缺少參數 hash' });
    }
    const status = await getOKXCrossChainStatus(hash, typeof chainId === 'string' ? chainId : undefined);
    if (!status) {
      return res.status(200).json({ found: false, message: '未查到跨鏈記錄（可能為同鏈交易或尚在處理中）' });
    }
    res.json({ found: true, ...status });
  } catch (error) {
    console.error('Cross-chain status error:', error);
    res.status(500).json({ error: '查詢失敗' });
  }
});

// Get aggregation quotes for all user assets
router.post('/quote', async (req, res) => {
  try {
    const { assets, targetChain, targetToken } = req.body;

    console.log('[quote] 收到請求:', { targetChain, targetToken, assetsCount: assets?.length ?? 0 });

    if (!assets || !targetChain || !targetToken) {
      return res.status(400).json({ error: 'Missing required parameters' });
    }

    const quotes = await getAggregationQuote(assets, targetChain, targetToken);
    console.log('[quote] 回傳:', { quotesCount: quotes?.quotes?.length ?? 0, quoteAssetsCount: quotes?.quoteAssets?.length ?? 0 });
    res.json(quotes);
  } catch (error) {
    console.error('Aggregation quote error:', error);
    res.status(500).json({ error: 'Failed to get aggregation quotes' });
  }
});

// Simulate aggregation transaction
router.post('/simulate', async (req, res) => {
  try {
    const { quotes, targetChain } = req.body;

    if (!quotes || !targetChain) {
      return res.status(400).json({ error: 'Missing required parameters' });
    }

    // Implementation for simulation
    res.json({ success: true });
  } catch (error) {
    console.error('Aggregation simulation error:', error);
    res.status(500).json({ error: 'Failed to simulate aggregation' });
  }
});

// Execute aggregation transaction
router.post('/execute', async (req, res) => {
  try {
    const { signedTx, chainIndex } = req.body;

    if (!signedTx || !chainIndex) {
      return res.status(400).json({ error: 'Missing required parameters' });
    }

    // Implementation for broadcasting
    res.json({ success: true });
  } catch (error) {
    console.error('Aggregation execution error:', error);
    res.status(500).json({ error: 'Failed to execute aggregation' });
  }
});

// Build transaction payload(s) for user to sign and send on-chain.
// Uses OKX aggregator for best swap path; one tx per quote (per chain).
router.post('/build-transaction', async (req, res) => {
  try {
    const { chainId, userAddress, quotes, quoteAssets } = req.body;

    console.log('[build-transaction] 收到請求:', {
      chainId,
      userAddress: userAddress?.slice(0, 10) + '...',
      targetToken: req.body.targetToken || 'ETH',
      quotesCount: quotes?.length ?? 0,
      quoteAssetsCount: quoteAssets?.length ?? 0,
    });

    if (!chainId || !userAddress) {
      return res.status(400).json({ error: 'Missing required parameters: chainId, userAddress' });
    }

    await AggregationSecurity.addHumanDelay(300, 1200);

    let transactions: Array<{ to: string; data: string; value: string; gasLimit: string; chainId: string; label?: string }> = [];

    if (quotes?.length && quoteAssets?.length && quotes.length === quoteAssets.length) {
      try {
        transactions = await buildAggregationTransactions(
          quoteAssets,
          quotes,
          String(chainId),
          req.body.targetToken || 'ETH',
          userAddress
        );
      } catch (e) {
        console.error('buildAggregationTransactions error:', e);
      }
    }

    // 日誌：每筆交易的關鍵資訊，方便排查錢包顯示金額異常
    transactions.forEach((tx, idx) => {
      const dataLen = tx.data?.length ?? 0;
      console.log(`[build-transaction] 第 ${idx + 1}/${transactions.length} 筆:`, {
        label: tx.label,
        chainId: tx.chainId,
        to: tx.to?.slice(0, 14) + '...',
        value: tx.value,
        dataLength: dataLen,
        dataPreview: tx.data?.slice(0, 66) + (dataLen > 66 ? '...' : ''),
      });
    });

    // 若因 OKX 限流(429) 等導致一筆交易都沒建出來，不再回傳「目標鏈 placeholder」，改回傳錯誤讓前端提示
    if (transactions.length === 0) {
      console.warn('[build-transaction] 無交易可回傳');
      return res.status(200).json({
        transactions: [],
        error: '暫時無法取得交易資料，請稍後再試（可能為 API 限流）',
      });
    }

    console.log('[build-transaction] 成功，回傳', transactions.length, '筆交易');
    res.json({ transactions });
  } catch (error) {
    console.error('Build transaction error:', error);
    res.status(500).json({ error: 'Failed to build transaction' });
  }
});

export default router;