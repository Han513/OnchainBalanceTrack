import { useState } from 'react';
import type { ChainBalance } from '../api/types';
import { ChainLogo } from './ChainLogo';

interface ChainRowProps {
  chain: ChainBalance;
}

function formatBalance(balance: string): string {
  const n = Number(balance);
  if (n === 0) return '0';
  if (n < 0.000_001) return '<0.000001';
  if (n < 1) return n.toFixed(6);
  if (n < 10_000) return n.toLocaleString(undefined, { maximumFractionDigits: 4 });
  return n.toLocaleString(undefined, { maximumFractionDigits: 2 });
}

export function ChainRow({ chain }: ChainRowProps) {
  const [open, setOpen] = useState(true);
  const [showAllTokens, setShowAllTokens] = useState(false);
  const chainUsd = chain.usdValue ?? 0;
  const hasAssets = chain.tokens.length > 0 || Number(chain.nativeBalance) > 0;

  const TOKEN_LIMIT = 4; // Native is 1, so 1 + 4 = 5 total items shown by default
  const visibleTokens = showAllTokens ? chain.tokens : chain.tokens.slice(0, TOKEN_LIMIT);
  const hiddenTokensCount = chain.tokens.length - TOKEN_LIMIT;

  return (
    <div className="rounded-xl bg-white/[0.03] border border-white/[0.06] overflow-hidden">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="w-full px-4 py-3 sm:px-5 sm:py-4 flex items-center justify-between gap-3 hover:bg-white/[0.02] transition text-left"
      >
        <div className="flex items-center gap-3 min-w-0">
          <ChainLogo icon={chain.icon} name={chain.name} className="w-9 h-9 sm:w-10 sm:h-10" />
          <div className="min-w-0">
            <p className="font-medium text-white truncate">{chain.name}</p>
            <p className="text-xs text-white/50 truncate">
              {chain.nativeSymbol} · {String(chain.chainId)}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          {chainUsd > 0 && (
            <span className="text-emerald-400 font-semibold tabular-nums">
              ${chainUsd.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </span>
          )}
          {!hasAssets && (
            <span className="text-white/40 text-sm">$0.00</span>
          )}
          <svg className={`w-4 h-4 text-white/40 transition-transform ${open ? 'rotate-180' : ''}`} fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden>
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
          </svg>
        </div>
      </button>
      {open && (
        <div className="px-4 pb-4 pt-0 sm:px-5 sm:pb-5 border-t border-white/[0.06]">
          <div className="space-y-2 pt-3">
            <div className="flex items-center justify-between text-sm">
              <span className="text-white/60">原生代幣</span>
              <span className="font-mono text-white tabular-nums">
                {formatBalance(chain.nativeBalance)} {chain.nativeSymbol}
              </span>
            </div>
            {visibleTokens.map((t) => (
              <div key={t.contractAddress ?? t.symbol} className="flex items-center justify-between text-sm">
                <span className="text-white/70">{t.symbol}</span>
                <span className="text-right tabular-nums">
                  <span className="font-mono text-white">{formatBalance(t.balance)}</span>
                  {typeof t.usdValue === 'number' && t.usdValue > 0 && (
                    <span className="ml-2 text-emerald-400/90 text-xs">
                      ≈ ${t.usdValue.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </span>
                  )}
                </span>
              </div>
            ))}
            
            {hiddenTokensCount > 0 && (
              <button
                type="button"
                onClick={() => setShowAllTokens((prev) => !prev)}
                className="w-full mt-3 py-1.5 text-xs text-white/40 hover:text-white/70 hover:bg-white/5 rounded-lg transition-colors border border-dashed border-white/10 flex items-center justify-center gap-1.5"
              >
                {showAllTokens ? (
                  <>
                    <span>收合項目</span>
                    <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 15l7-7 7 7" />
                    </svg>
                  </>
                ) : (
                  <>
                    <span>展開其餘 {hiddenTokensCount} 項代幣</span>
                    <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                    </svg>
                  </>
                )}
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
