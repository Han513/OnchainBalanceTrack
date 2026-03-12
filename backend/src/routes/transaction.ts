import express from 'express';
import { signRequest } from '../services/okx/sign.js';

const router = express.Router();

// Get simulated transaction data
router.post('/simulate', async (req, res) => {
  try {
    const { signedTx, chainIndex, fromAddress, toAddress } = req.body;

    if (!signedTx || !chainIndex) {
      return res.status(400).json({ error: 'Missing required parameters' });
    }

    const apiKey = process.env.OKX_API_KEY;
    const secretKey = process.env.OKX_SECRET_KEY;
    const passphrase = process.env.OKX_PASSPHRASE;

    if (!apiKey || !secretKey || !passphrase) {
      return res.status(500).json({ error: 'OKX API credentials not configured' });
    }

    // Simulate transaction using OKX API
    const requestPath = '/api/v6/dex/pre-transaction/simulate';
    const body = JSON.stringify({
      fromAddress,
      toAddress,
      chainIndex,
      txAmount: '0',
      extJson: {
        inputData: '0x', // This would be actual calldata from the quote
      },
    });

    const { sign, timestamp } = signRequest('POST', requestPath, body, secretKey);

    const simulationResponse = await fetch('https://web3.okx.com' + requestPath, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'OK-ACCESS-KEY': apiKey,
        'OK-ACCESS-SIGN': sign,
        'OK-ACCESS-TIMESTAMP': timestamp,
        'OK-ACCESS-PASSPHRASE': passphrase,
      },
      body,
    });

    if (!simulationResponse.ok) {
      return res.status(500).json({ error: 'Failed to simulate transaction' });
    }

    const simulationData = await simulationResponse.json();
    res.json(simulationData);
  } catch (error) {
    console.error('Transaction simulation error:', error);
    res.status(500).json({ error: 'Failed to simulate transaction' });
  }
});

// Broadcast signed transaction
router.post('/broadcast', async (req, res) => {
  try {
    const { signedTx, chainIndex, address } = req.body;

    if (!signedTx || !chainIndex || !address) {
      return res.status(400).json({ error: 'Missing required parameters' });
    }

    const apiKey = process.env.OKX_API_KEY;
    const secretKey = process.env.OKX_SECRET_KEY;
    const passphrase = process.env.OKX_PASSPHRASE;

    if (!apiKey || !secretKey || !passphrase) {
      return res.status(500).json({ error: 'OKX API credentials not configured' });
    }

    // Broadcast transaction using OKX API
    const requestPath = '/api/v6/dex/pre-transaction/broadcast-transaction';
    const body = JSON.stringify({
      signedTx,
      chainIndex,
      address,
      extraData: JSON.stringify({
        enableMevProtection: true,
      }),
    });

    const { sign, timestamp } = signRequest('POST', requestPath, body, secretKey);

    const broadcastResponse = await fetch('https://web3.okx.com' + requestPath, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'OK-ACCESS-KEY': apiKey,
        'OK-ACCESS-SIGN': sign,
        'OK-ACCESS-TIMESTAMP': timestamp,
        'OK-ACCESS-PASSPHRASE': passphrase,
      },
      body,
    });

    if (!broadcastResponse.ok) {
      return res.status(500).json({ error: 'Failed to broadcast transaction' });
    }

    const broadcastData = await broadcastResponse.json();
    res.json(broadcastData);
  } catch (error) {
    console.error('Transaction broadcast error:', error);
    res.status(500).json({ error: 'Failed to broadcast transaction' });
  }
});

export default router;