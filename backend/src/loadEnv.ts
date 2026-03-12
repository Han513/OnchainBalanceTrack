/**
 * 必須最先載入，讓 .env 在其它模組讀取 process.env 前就載入。
 * ESM 會提升 import，因此 dotenv 須在獨立檔案並由 index 第一個 import。
 */
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootEnv = path.resolve(__dirname, '../../.env');
const cwdEnv = path.resolve(process.cwd(), '.env');
const parentEnv = path.resolve(process.cwd(), '../.env');

for (const p of [rootEnv, cwdEnv, parentEnv]) {
  const r = dotenv.config({ path: p });
  if (r.parsed && Object.keys(r.parsed).length > 0) {
    console.log('Loaded .env from', p);
    break;
  }
}

const okxSet = !!(process.env.OKX_API_KEY && process.env.OKX_SECRET_KEY && process.env.OKX_PASSPHRASE);
const projectIdSet = !!process.env.OKX_PROJECT_ID;
console.log('OKX API configured:', okxSet, '| OKX_API_KEY:', !!process.env.OKX_API_KEY, 'OKX_SECRET_KEY:', !!process.env.OKX_SECRET_KEY, 'OKX_PASSPHRASE:', !!process.env.OKX_PASSPHRASE, 'OKX_PROJECT_ID:', projectIdSet);
if (okxSet && !projectIdSet) {
  console.warn('[OKX] 未設定 OKX_PROJECT_ID，跨鏈 API 將回傳 50050。請在 .env 設定 OKX_PROJECT_ID（於 OKX 開發者中心建立專案取得）');
}
