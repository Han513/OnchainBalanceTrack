import { useState } from 'react';
import type { DeFiProtocol } from '../api/types';

interface DeFiRowProps {
  protocol: DeFiProtocol;
}

export function DeFiRow({ protocol }: DeFiRowProps) {
  const [open, setOpen] = useState(false);
  const protocolUsd = protocol.usdValue ?? 0;

  return (
    <div className="rounded-xl bg-white/[0.03] border border-white/[0.06] overflow-hidden">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="w-full px-4 py-3 sm:px-5 sm:py-4 flex items-center justify-between gap-3 hover:bg-white/[0.02] transition text-left"
      >
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-9 h-9 sm:w-10 sm:h-10 shrink-0 bg-white/10 rounded-full flex items-center justify-center overflow-hidden p-1 border border-white/10">
            {protocol.logo ? (
              <img src={protocol.logo} alt={protocol.name} className="w-full h-full object-contain rounded-full" />
            ) : (
              <span className="text-white/50 text-xs font-bold">{protocol.name.slice(0, 2).toUpperCase()}</span>
            )}
          </div>
          <div className="min-w-0">
            <p className="font-medium text-white truncate flex items-center gap-2">
              {protocol.name}
              {protocol.url && (
                <a 
                  href={protocol.url} 
                  target="_blank" 
                  rel="noreferrer" 
                  onClick={(e) => e.stopPropagation()}
                  className="text-emerald-400/60 hover:text-emerald-400 transition"
                >
                  <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
                  </svg>
                </a>
              )}
            </p>
            <p className="text-xs text-white/50 truncate">
              {protocol.chains.length} 條鏈互動
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          {protocolUsd > 0 ? (
            <span className="text-emerald-400 font-semibold tabular-nums">
              ${protocolUsd.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </span>
          ) : (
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
            <p className="text-white/50 text-xs">
              DeFi 協議內部資產分佈由 OKX Web3 API 彙總提供，此處僅展示各協議的整體價值。
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
