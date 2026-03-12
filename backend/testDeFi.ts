import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';
import { signRequest } from './src/services/okx/sign.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.join(__dirname, '../.env') });

const apiKey = process.env.OKX_API_KEY;
const secretKey = process.env.OKX_SECRET_KEY;
const passphrase = process.env.OKX_PASSPHRASE;

const BASE_URL = 'https://web3.okx.com';

async function testOKX(address: string) {
  const requestPath = `/api/v6/dex/balance/total-value-by-address?address=${address}&chains=1&assetType=2`;
  
  const { sign, timestamp } = signRequest('GET', requestPath, '', secretKey!);
  
  const res = await fetch(BASE_URL + requestPath, {
    method: 'GET',
    headers: {
      'OK-ACCESS-KEY': apiKey!,
      'OK-ACCESS-SIGN': sign,
      'OK-ACCESS-TIMESTAMP': timestamp,
      'OK-ACCESS-PASSPHRASE': passphrase!,
    },
  });

  const data = await res.json();
  console.log('GET total-value-by-address with assetType=2');
  console.log(JSON.stringify(data, null, 2));

  // Also test v5
  const postPath = '/api/v5/defi/user/asset/platform/list';
  const body = JSON.stringify({
    walletAddressList: [{ chainId: "1", walletAddress: address }]
  });
  const signPost = signRequest('POST', postPath, body, secretKey!);
  
  const posPath = `/api/v5/defi/user/position?address=${address}&protocolId=1`; // Uniswap V2
  const posSign = signRequest('GET', posPath, '', secretKey!);
  
  const posRes = await fetch(BASE_URL + posPath, {
    method: 'GET',
    headers: {
      'OK-ACCESS-KEY': apiKey!,
      'OK-ACCESS-SIGN': posSign.sign,
      'OK-ACCESS-TIMESTAMP': posSign.timestamp,
      'OK-ACCESS-PASSPHRASE': passphrase!,
    },
  });
  console.log('\nGET user/position (Uniswap V2)');
  console.log(JSON.stringify(await posRes.json(), null, 2));
}

// Justin Sun's main address
testOKX('0x3DdfA8eC3052539b6C9549F12cEA2C295cfF5296');
