import crypto from 'crypto';

/**
 * OKX OnchainOS API 簽名
 * 文檔：https://web3.okx.com/onchain-os/dev-docs/home/api-access-and-usage
 * prehash = timestamp + method + requestPath [+ body for POST]
 * sign = Base64(HMAC-SHA256(prehash, secret_key))
 */
export function signRequest(
  method: string,
  requestPath: string,
  body: string,
  secretKey: string
): { sign: string; timestamp: string } {
  const timestamp = new Date().toISOString();
  const prehash = body ? timestamp + method + requestPath + body : timestamp + method + requestPath;
  const hmac = crypto.createHmac('sha256', secretKey);
  hmac.update(prehash);
  const sign = hmac.digest('base64');
  return { sign, timestamp };
}
