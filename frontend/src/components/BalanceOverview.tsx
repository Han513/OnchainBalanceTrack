import type { BalanceResult } from '../api/types';
import { ChainRow } from './ChainRow';
import { DeFiRow } from './DeFiRow';

interface BalanceOverviewProps {
  result: BalanceResult;
  lastUpdated?: Date;
  onRefresh?: () => void;
  refreshing?: boolean;
}

export function BalanceOverview({ result, lastUpdated, onRefresh, refreshing }: BalanceOverviewProps) {
  const chainsWithValue = result.chains.filter((c) => (c.usdValue ?? 0) > 0);
  const totalChains = chainsWithValue.length;
  const totalAssets = chainsWithValue.reduce((sum, c) => sum + 1 + c.tokens.length, 0);
  const totalUsd = result.totalNetWorthUsd ?? result.totalUsd ?? 0;
  
  const sortedChains = [...chainsWithValue].sort((a, b) => (b.usdValue ?? 0) - (a.usdValue ?? 0));
  const sortedDeFi = [...(result.defiProtocols ?? [])].sort((a, b) => b.usdValue - a.usdValue);

  return (
    <div className="space-y-6">
      <div className="rounded-2xl bg-gradient-to-br from-white/[0.08] to-white/[0.02] border border-white/10 px-5 py-6 sm:px-8 sm:py-8">
        <div className="flex flex-col gap-3">
          <div>
            <p className="text-white/40 text-[11px] font-bold uppercase tracking-widest mb-1.5 flex items-center gap-1.5">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400"></span>
              {result.defiProtocols?.length ? '總淨值 (錢包+DeFi)' : '總資產估值'}
            </p>
            <p className="text-2xl sm:text-3xl font-bold text-white tabular-nums tracking-tight">
              ${totalUsd.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              <span className="text-sm font-normal text-white/40 ml-1.5">USDT</span>
            </p>
            {lastUpdated && (
              <p className="text-white/30 text-xs mt-2">
                更新於 {lastUpdated.toLocaleTimeString('zh-TW', { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
              </p>
            )}
          </div>
          {onRefresh && (
            <button
              type="button"
              onClick={onRefresh}
              disabled={refreshing}
              className="self-start px-4 py-1.5 rounded-lg bg-white/5 hover:bg-white/15 disabled:opacity-50 text-xs font-medium text-white transition-colors border border-white/10 mt-2"
            >
              {refreshing ? '更新中…' : '重新整理'}
            </button>
          )}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-x-3 gap-y-2 text-xs text-white/50 bg-black/20 px-4 py-2 rounded-xl mx-4 sm:mx-6 border border-white/5">
        <span className="font-mono text-white/70">{result.address.slice(0, 8)}…{result.address.slice(-6)}</span>
        <span aria-hidden className="text-white/20">|</span>
        <span>{totalChains} 條鏈</span>
        <span aria-hidden className="text-white/20">|</span>
        <span>{totalAssets} 鏈上資產</span>
        {sortedDeFi.length > 0 && (
          <>
            <span aria-hidden className="text-white/20">|</span>
            <span className="text-violet-300/80">{sortedDeFi.length} 個 DeFi 協議</span>
          </>
        )}
      </div>

      <div className="space-y-6 px-4 sm:px-6 pb-6">
        <div className="space-y-3">
          <h2 className="text-xs font-semibold text-white/40 uppercase tracking-widest px-1">錢包資產按鏈查看</h2>
          <div className="space-y-2.5">
            {sortedChains.length === 0 ? (
              <p className="text-white/40 text-sm py-4 px-4 rounded-xl bg-white/[0.02] border border-white/[0.06]">
                僅顯示有價值的鏈；目前無餘額 &gt; 0 的鏈上資產
              </p>
            ) : (
              sortedChains.map((chain) => (
                <ChainRow key={String(chain.chainId)} chain={chain} />
              ))
            )}
          </div>
        </div>

        {sortedDeFi.length > 0 && (
          <div className="space-y-3 pt-2">
            <h2 className="text-xs font-semibold text-violet-300/60 uppercase tracking-widest px-1 flex items-center gap-2">
              <span className="w-1.5 h-1.5 rounded-full bg-violet-400"></span>
              DeFi 投資部位
            </h2>
            <div className="space-y-2.5">
              {sortedDeFi.map((protocol) => (
                <DeFiRow key={protocol.name} protocol={protocol} />
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
