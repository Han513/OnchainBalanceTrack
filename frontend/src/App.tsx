import { useState, useMemo, useEffect } from 'react';
import { useWalletBalance } from './hooks/useWalletBalance';
import { AddressInput } from './components/AddressInput';
import { BalanceOverview } from './components/BalanceOverview';
import { LoadingState } from './components/LoadingState';
import { AggregationPage } from './components/AggregationPage';

console.log('[App.tsx] Module loaded')

function App() {
  console.log('[App] Component rendering')
  
  try {
  const [currentPage, setCurrentPage] = useState<'balance' | 'aggregation'>('balance');
  const { data, batchData, loading, error, query, queryBatch, refresh, lastUpdated } = useWalletBalance();
  const [sortOrder, setSortOrder] = useState<'desc' | 'asc'>('desc');
  const [showScrollTop, setShowScrollTop] = useState(false);

  useEffect(() => {
    const handleScroll = () => {
      if (window.scrollY > 400) {
        setShowScrollTop(true);
      } else {
        setShowScrollTop(false);
      }
    };

    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  const scrollToTop = () => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSubmit = (addresses: string[]) => {
    if (addresses.length === 1) query(addresses[0]);
    else queryBatch(addresses);
  };

  const sortedResults = useMemo(() => {
    if (!batchData?.results) return [];
    return [...batchData.results].sort((a, b) => {
      const aVal = a.totalNetWorthUsd ?? a.totalUsd ?? 0;
      const bVal = b.totalNetWorthUsd ?? b.totalUsd ?? 0;
      return sortOrder === 'desc' ? bVal - aVal : aVal - bVal;
    });
  }, [batchData?.results, sortOrder]);

  return (
    <div className="min-h-screen bg-[#0b0f10] text-white overflow-x-hidden">
      <div className="max-w-7xl mx-auto px-4 py-8 sm:py-12 relative">
        <header className="text-center mb-8 sm:mb-12 max-w-2xl mx-auto">
          <div className="flex justify-center gap-4 mb-4">
            <button
              onClick={() => setCurrentPage('balance')}
              className={`px-4 py-2 rounded-lg font-medium transition-colors ${
                currentPage === 'balance'
                  ? 'bg-blue-600 text-white'
                  : 'bg-white/10 text-white/70 hover:bg-white/20'
              }`}
            >
              資產總覽
            </button>
            <button
              onClick={() => setCurrentPage('aggregation')}
              className={`px-4 py-2 rounded-lg font-medium transition-colors ${
                currentPage === 'aggregation'
                  ? 'bg-blue-600 text-white'
                  : 'bg-white/10 text-white/70 hover:bg-white/20'
              }`}
            >
              一鍵歸集
            </button>
          </div>
          <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-transparent bg-clip-text bg-gradient-to-r from-blue-400 to-emerald-400 mb-2">
            {currentPage === 'balance' ? '鏈上資產總覽' : '一鍵歸集資產'}
          </h1>
          <p className="text-white/50 text-base sm:text-lg">
            {currentPage === 'balance'
              ? '輸入錢包地址，彙總多鏈資產與 USDT 估值 · 參考 DeBank 體驗'
              : '連接錢包，一鍵將所有資產歸集到目標鏈的原生代幣'
            }
          </p>
        </header>

        {currentPage === 'balance' ? (
          <>
            <div className="mb-10 max-w-2xl mx-auto">
              <AddressInput onSubmit={handleSubmit} loading={loading} error={error} />
            </div>

        {loading && !data && !batchData && (
          <div className="max-w-2xl mx-auto">
            <LoadingState />
          </div>
        )}

        {!loading && batchData && batchData.results.length > 0 && (
          <div className="space-y-8">
            <div className="max-w-3xl mx-auto rounded-3xl bg-gradient-to-br from-white/[0.08] to-white/[0.02] border border-white/10 px-6 py-8 sm:px-10 sm:py-10 shadow-2xl backdrop-blur-sm text-center">
              <p className="text-white/50 text-sm font-semibold uppercase tracking-widest mb-2">批次總資產估值</p>
              <p className="text-4xl sm:text-6xl font-bold text-white tabular-nums tracking-tight">
                ${batchData.totalUsd.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                <span className="text-2xl font-normal text-white/50 ml-2">USDT</span>
              </p>
              <div className="mt-4 flex flex-col items-center gap-1 justify-center">
                {lastUpdated && (
                  <p className="text-emerald-400/80 text-xs font-medium bg-emerald-400/10 px-3 py-1 rounded-full">
                    更新於 {lastUpdated.toLocaleTimeString('zh-TW', { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
                  </p>
                )}
                <p className="text-white/40 text-sm mt-2">
                  共 {batchData.results.length} 個錢包
                </p>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row items-center justify-between gap-4 py-4 border-b border-white/5">
              <h2 className="text-xl font-medium text-white/90">
                錢包列表 ({batchData.results.length})
              </h2>
              <button 
                onClick={() => setSortOrder(prev => prev === 'desc' ? 'asc' : 'desc')}
                className="px-4 py-2 rounded-xl bg-white/5 hover:bg-white/10 text-sm font-medium transition-colors border border-white/10 flex items-center gap-2 hover:border-white/20"
              >
                資產排序: {sortOrder === 'desc' ? '最高到最低 ↓' : '最低到最高 ↑'}
              </button>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-6">
              {sortedResults.map((result) => (
                <div 
                  key={result.address} 
                  className="rounded-3xl border border-white/10 bg-white/[0.02] overflow-hidden transition-all duration-300 hover:-translate-y-1.5 hover:shadow-[0_20px_40px_-15px_rgba(56,189,248,0.15)] hover:border-sky-500/30 backdrop-blur-md"
                >
                  <BalanceOverview
                    result={result}
                    lastUpdated={undefined}
                    onRefresh={undefined}
                    refreshing={false}
                  />
                </div>
              ))}
            </div>
          </div>
        )}

        {!loading && data && !batchData && (
          <div className="max-w-2xl mx-auto rounded-3xl border border-white/10 bg-white/[0.02] overflow-hidden transition-all duration-300 hover:shadow-[0_20px_40px_-15px_rgba(56,189,248,0.15)] hover:border-sky-500/30 backdrop-blur-md">
            <BalanceOverview
              result={data}
              lastUpdated={lastUpdated}
              onRefresh={refresh}
              refreshing={loading}
            />
          </div>
        )}

        {!loading && !data && !batchData && !error && (
          <div className="max-w-2xl mx-auto rounded-3xl border border-white/10 bg-gradient-to-b from-white/[0.04] to-transparent px-6 py-20 text-center shadow-lg">
            <div className="w-16 h-16 mx-auto mb-4 bg-white/5 rounded-full flex items-center justify-center">
              <svg className="w-8 h-8 text-white/30" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
              </svg>
            </div>
            <p className="text-white/60 font-medium text-lg mb-2">尚未查詢資產</p>
            <p className="text-white/40 text-sm max-w-sm mx-auto">輸入 EVM 錢包地址 (0x...) 即可查詢。批次查詢請使用逗號或換行分隔，最多可查詢 100 個地址。</p>
          </div>
        )}

        {!loading && !data && !batchData && !error && (
          <div className="max-w-2xl mx-auto rounded-3xl border border-white/10 bg-gradient-to-b from-white/[0.04] to-transparent px-6 py-20 text-center shadow-lg">
            <div className="w-16 h-16 mx-auto mb-4 bg-white/5 rounded-full flex items-center justify-center">
              <svg className="w-8 h-8 text-white/30" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
              </svg>
            </div>
            <p className="text-white/60 font-medium text-lg mb-2">尚未查詢資產</p>
            <p className="text-white/40 text-sm max-w-sm mx-auto">輸入 EVM 錢包地址 (0x...) 即可查詢。批次查詢請使用逗號或換行分隔，最多可查詢 100 個地址。</p>
          </div>
        )}

        <footer className="mt-16 pt-8 border-t border-white/5 text-center text-white/30 text-xs flex flex-col items-center gap-2">
          <p>資產估值及幣價皆由 OKX Web3 API 實時提供</p>
          <div className="w-1 h-1 rounded-full bg-white/20"></div>
          <p>Designed with ❤️</p>
        </footer>

        {/* Scroll To Top Button */}
        <button
          onClick={scrollToTop}
          className={`fixed right-6 bottom-6 sm:right-8 sm:bottom-8 p-3 sm:p-4 rounded-full bg-sky-500/80 hover:bg-sky-400 text-white shadow-[0_0_20px_rgba(14,165,233,0.3)] backdrop-blur-md transition-all duration-300 z-50 ${
            showScrollTop ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-10 pointer-events-none'
          }`}
          aria-label="回頂部"
        >
          <svg className="w-5 h-5 sm:w-6 sm:h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 15l7-7 7 7" />
          </svg>
        </button>
        </>
        ) : (
          <AggregationPage />
        )}
      </div>
    </div>
    )
  } catch (error) {
    console.error('[App] Error during render:', error)
    return (
      <div className="min-h-screen bg-red-900 text-white flex items-center justify-center">
        <div className="text-center">
          <h1 className="text-4xl font-bold mb-4">应用程序错误</h1>
          <p className="text-lg mb-4">{String(error)}</p>
          <button onClick={() => window.location.reload()} className="px-4 py-2 bg-red-600 rounded">
            重新加载
          </button>
        </div>
      </div>
    )
  }
}

export default App;
