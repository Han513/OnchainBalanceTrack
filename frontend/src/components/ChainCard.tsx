import type { ChainBalance } from '../api/types';

interface ChainCardProps {
  chain: ChainBalance;
}

function formatBalance(balance: string, _decimals: number): string {
  const n = Number(balance);
  if (n === 0) return '0';
  if (n < 0.000_001) return '<0.000001';
  if (n < 1) return n.toFixed(6);
  if (n < 10_000) return n.toLocaleString(undefined, { maximumFractionDigits: 4 });
  return n.toLocaleString(undefined, { maximumFractionDigits: 2 });
}

export function ChainCard({ chain }: ChainCardProps) {
  return (
    <div className="rounded-2xl bg-white/5 border border-white/10 overflow-hidden">
      <div className="px-5 py-4 border-b border-white/10 flex items-center justify-between">
        <h3 className="font-semibold text-lg text-white">{chain.name}</h3>
        <span className="text-white/60 text-sm">
          {chain.nativeSymbol} · {chain.chainId}
        </span>
      </div>
      <div className="p-5 space-y-4">
        {typeof chain.usdValue === 'number' && chain.usdValue > 0 && (
          <div className="flex items-center justify-between py-1 text-sm">
            <span className="text-white/50">鏈上估值</span>
            <span className="text-emerald-400 font-medium">
              ${chain.usdValue.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })} USDT
            </span>
          </div>
        )}
        <div className="flex items-center justify-between py-2">
          <span className="text-white/70">原生代幣</span>
          <span className="font-mono text-white">
            {formatBalance(chain.nativeBalance, chain.nativeDecimals)} {chain.nativeSymbol}
          </span>
        </div>
        {chain.tokens.length > 0 && (
          <div className="pt-2 border-t border-white/10">
            <p className="text-white/60 text-sm mb-2">代幣</p>
            <ul className="space-y-2">
              {chain.tokens.map((t) => (
                <li
                  key={t.contractAddress ?? t.symbol}
                  className="flex items-center justify-between text-sm gap-2"
                >
                  <span className="text-white/80">{t.symbol}</span>
                  <span className="text-right">
                    <span className="font-mono text-white">
                      {formatBalance(t.balance, t.decimals)}
                    </span>
                    {typeof t.usdValue === 'number' && t.usdValue > 0 && (
                      <span className="ml-2 text-emerald-400/90 text-xs">
                        ≈ ${t.usdValue.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                      </span>
                    )}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </div>
  );
}
