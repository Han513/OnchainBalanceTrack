const API_BASE = '/api';

const backendUnreachableMsg = '後端連線失敗，請確認已啟動後端：在 backend 目錄執行 npm run dev';

function handleNotOk(res: Response, body: { error?: string }): never {
  const msg = body?.error ?? `Request failed: ${res.status}`;
  if (res.status === 503) throw new Error('後端未設定 OKX API，請在 .env 設定 OKX_API_KEY、OKX_SECRET_KEY、OKX_PASSPHRASE');
  if (res.status === 500 || res.status === 502) throw new Error(backendUnreachableMsg);
  throw new Error(msg);
}

export async function fetchBalance(address: string): Promise<BalanceResult> {
  try {
    const res = await fetch(
      `${API_BASE}/balance?address=${encodeURIComponent(address.trim())}`,
      { method: 'GET' }
    );
    const body = await res.json().catch(() => ({})) as { error?: string } | BalanceResult;
    if (!res.ok) handleNotOk(res, body as { error?: string });
    return body as BalanceResult;
  } catch (e) {
    if (e instanceof TypeError && (e.message === 'Failed to fetch' || e.message.includes('fetch'))) throw new Error(backendUnreachableMsg);
    throw e;
  }
}

export async function fetchBalanceBatch(addresses: string[]): Promise<BatchBalanceResponse> {
  try {
    const res = await fetch(`${API_BASE}/balance/batch`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ addresses }),
    });
    const body = await res.json().catch(() => ({})) as { error?: string } | BatchBalanceResponse;
    if (!res.ok) handleNotOk(res, body as { error?: string });
    return body as BatchBalanceResponse;
  } catch (e) {
    if (e instanceof TypeError && (e.message === 'Failed to fetch' || e.message.includes('fetch'))) throw new Error(backendUnreachableMsg);
    throw e;
  }
}
