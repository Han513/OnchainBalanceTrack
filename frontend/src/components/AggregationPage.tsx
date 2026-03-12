import { useState, useEffect, useRef } from 'react'
import { useAccount, useSwitchChain } from 'wagmi'
import { WalletConnect } from './WalletConnect'
import { LoadingState } from './LoadingState'
import { AggregationAnimation } from './AggregationAnimation'
import { useAggregationTransaction } from '../hooks/useAggregationTransaction'
import {
  humanDelay,
  READING_MIN_MS,
  READING_MAX_MS,
  BEFORE_REQUEST_MIN_MS,
  BEFORE_REQUEST_MAX_MS,
  BEFORE_SIGN_MIN_MS,
  BEFORE_SIGN_MAX_MS,
} from '../utils/humanLikeDelay'

interface Asset {
  symbol: string
  balance: string
  usdValue: number
  chain: string
  address: string
}

interface Quote {
  fromToken: string
  toToken: string
  amount: string
  expectedOutput: string
  expectedUsd?: number
  gasFee: string
  estimatedTime: string
  chainId?: string
}

interface QuoteAsset {
  chain: string
  address: string
  symbol: string
  balance: string
}

const EXPLORER_BY_CHAIN: Record<string, string> = {
  '1': 'https://etherscan.io',
  '56': 'https://bscscan.com',
  '42161': 'https://arbiscan.io',
  '137': 'https://polygonscan.com',
  '10': 'https://optimistic.etherscan.io',
  '8453': 'https://basescan.org',
}

const TARGET_CHAINS = [
  { id: '42161', name: 'Arbitrum', symbol: 'ARB' },
  { id: '1', name: 'Ethereum', symbol: 'ETH' },
  { id: '56', name: 'BSC', symbol: 'BNB' },
  { id: '137', name: 'Polygon', symbol: 'MATIC' },
]

export function AggregationPage() {
  const { address, isConnected } = useAccount()
  const { switchChainAsync } = useSwitchChain()
  const { signAndSendTransaction, isPending: txPending, isConfirming, isConfirmed, txHash } = useAggregationTransaction()
  const [assets, setAssets] = useState<Asset[]>([])
  const [assetError, setAssetError] = useState<string>('')
  const [selectedChain, setSelectedChain] = useState(TARGET_CHAINS[0])
  const [targetToken, setTargetToken] = useState('ETH')
  const [quotes, setQuotes] = useState<Quote[]>([])
  const [quoteAssets, setQuoteAssets] = useState<QuoteAsset[]>([])
  const [loading, setLoading] = useState(false)
  const [simulating, setSimulating] = useState(false)
  const [executing, setExecuting] = useState(false)
  const [totalExpected, setTotalExpected] = useState(0)
  const [totalUsd, setTotalUsd] = useState(0)
  const [totalGas, setTotalGas] = useState(0)
  const [executeError, setExecuteError] = useState<string>('')
  const [executeSuccess, setExecuteSuccess] = useState<string>('')
  /** 本次執行已提交的 TxHash 列表，方便用戶查詢與紀錄 */
  const [submittedTxHashes, setSubmittedTxHashes] = useState<string[]>([])
  /** 每筆交易的 { hash, chainId }，供跨鏈狀態查詢 */
  const [submittedTxInfos, setSubmittedTxInfos] = useState<{ hash: string; chainId: string }[]>([])
  /** 跨鏈狀態查詢 */
  const [crossChainQueryHash, setCrossChainQueryHash] = useState('')
  const [crossChainQueryChainId, setCrossChainQueryChainId] = useState('')
  const [crossChainStatus, setCrossChainStatus] = useState<{
    found: boolean
    message?: string
    status?: string
    detailStatus?: string
    fromTxHash?: string
    toTxHash?: string
    toChainId?: string
    errorMsg?: string
    sourceChainGasfee?: string
    destinationChainGasfee?: string
    crossChainFee?: { symbol?: string; amount?: string }
  } | null>(null)
  const [crossChainStatusLoading, setCrossChainStatusLoading] = useState(false)
  const [gasReserveNote, setGasReserveNote] = useState<string>('')
  const [aggregationScopeNote, setAggregationScopeNote] = useState<string>('')
  /** 人性化：用戶需勾選「已確認」後才能執行 */
  const [confirmChecked, setConfirmChecked] = useState(false)
  /** 報價出現後延遲再顯示執行區，模擬閱讀時間 */
  const [executeSectionReady, setExecuteSectionReady] = useState(false)
  /** 當前步驟提示，讓操作更像真人 */
  const [stepMessage, setStepMessage] = useState<string>('')
  const readingTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  // selection map of assets (key=chain-address)
  const [selectedMap, setSelectedMap] = useState<Record<string, boolean>>({})

  // derive selected assets and their USD total
  const selectedAssets = assets.filter(a => selectedMap[`${a.chain}-${a.address}`])
  const selectedTotalUsd = selectedAssets.reduce((sum, a) => sum + a.usdValue, 0)

  // Fetch user assets when wallet connected
  useEffect(() => {
    if (isConnected && address) {
      fetchAssets()
    }
  }, [isConnected, address])

  // when assets list changes, select all by default
  useEffect(() => {
    const map: Record<string, boolean> = {}
    assets.forEach(a => {
      map[`${a.chain}-${a.address}`] = true
    })
    setSelectedMap(map)
  }, [assets])

  const fetchAssets = async () => {
    if (!address) return
    setLoading(true)
    setAssetError('')
    try {
      const response = await fetch(`/api/balance?address=${address}`)
      const data = await response.json()
      if (data.chains) {
        const allAssets: Asset[] = []
        data.chains.forEach((chain: any) => {
          chain.tokens.forEach((token: any) => {
            allAssets.push({
              symbol: token.symbol || 'Unknown',
              balance: token.balance || '0',
              usdValue: typeof token.usdValue === 'number' ? token.usdValue : 0,
              chain: chain.name || 'Unknown Chain',
              address: token.contractAddress || token.address || '',
            })
          })
        })
        setAssets(allAssets)
      }
    } catch (error) {
      console.error('Failed to fetch assets:', error)
      setAssetError('Failed to fetch assets: ' + (error instanceof Error ? error.message : String(error)))
    }
    setLoading(false)
  }

  const queryCrossChainStatus = async () => {
    const hash = crossChainQueryHash.trim()
    if (!hash) return
    setCrossChainStatusLoading(true)
    setCrossChainStatus(null)
    try {
      const params = new URLSearchParams({ hash })
      if (crossChainQueryChainId) params.set('chainId', crossChainQueryChainId)
      const res = await fetch(`/api/aggregation/cross-chain-status?${params}`)
      const data = await res.json()
      setCrossChainStatus(data)
    } catch (e) {
      setCrossChainStatus({ found: false, message: '查詢失敗，請稍後重試' })
    }
    setCrossChainStatusLoading(false)
  }

  const getQuotes = async () => {
    if (!selectedAssets.length) return
    setSimulating(true)
    try {
      console.log('[AggregationPage] 請求報價:', { targetChain: selectedChain.id, targetToken, assetsCount: selectedAssets.length })
      const response = await fetch('/api/aggregation/quote', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          assets: selectedAssets,
          targetChain: selectedChain.id,
          targetToken,
        }),
      })
      const data = await response.json()
      console.log('[AggregationPage] 報價回應:', { quotesCount: data.quotes?.length ?? 0, quoteAssetsCount: data.quoteAssets?.length ?? 0, totalExpected: data.totalExpected })
      setQuotes(data.quotes || [])
      setQuoteAssets(data.quoteAssets || [])
      setTotalExpected(data.totalExpected || 0)
      setTotalGas(data.totalGas || 0)
      setTotalUsd(data.totalExpectedUsd || 0)
      setGasReserveNote(data.gasReserveNote || '')
      setAggregationScopeNote(data.aggregationScopeNote || '')
      setExecuteSectionReady(false)
      setConfirmChecked(false)
      setExecuteError('')
      setExecuteSuccess('')
      setStepMessage('')
      if (readingTimerRef.current) clearTimeout(readingTimerRef.current)
      const readingMs = Math.floor(Math.random() * (READING_MAX_MS - READING_MIN_MS + 1)) + READING_MIN_MS
      readingTimerRef.current = setTimeout(() => {
        setExecuteSectionReady(true)
        readingTimerRef.current = null
      }, readingMs)
    } catch (error) {
      console.error('Failed to get quotes:', error)
    }
    setSimulating(false)
  }


  // 當最後一筆交易已上鏈確認後，關閉執行中狀態並顯示成功
  useEffect(() => {
    if (executing && txHash && isConfirmed) {
      setExecuting(false)
      setExecuteSuccess(`歸集交易已上鏈成功！TxHash: ${txHash}`)
    }
  }, [executing, txHash, isConfirmed])

  // 單筆交易：若超過 90 秒仍未確認，仍關閉執行中並顯示已提交的 TxHash，避免卡住且無紀錄
  useEffect(() => {
    if (!executing || !txHash || submittedTxHashes.length !== 1) return
    const t = setTimeout(() => {
      setExecuting(false)
      setExecuteSuccess(`交易已提交，若長時間未確認請至區塊鏈瀏覽器查看：${txHash}`)
    }, 90_000)
    return () => clearTimeout(t)
  }, [executing, txHash, submittedTxHashes.length])

  useEffect(() => {
    return () => {
      if (readingTimerRef.current) clearTimeout(readingTimerRef.current)
    }
  }, [])

  const executeAggregation = async () => {
    if (!quotes.length || !address) return
    if (!confirmChecked) return

    setExecuting(true)
    setExecuteError('')
    setExecuteSuccess('')
    setSubmittedTxHashes([])
    setSubmittedTxInfos([])

    try {
      setStepMessage('正在準備...')
      await humanDelay(BEFORE_REQUEST_MIN_MS, BEFORE_REQUEST_MAX_MS)

      setStepMessage('正在準備交易（聚合器最佳路徑）...')
      const buildRes = await fetch('/api/aggregation/build-transaction', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          chainId: selectedChain.id,
          userAddress: address,
          targetToken,
          quotes,
          quoteAssets: quoteAssets.length ? quoteAssets : undefined,
        }),
      })
      if (!buildRes.ok) {
        const err = await buildRes.json().catch(() => ({}))
        throw new Error(err.error || '獲取交易數據失敗')
      }
      const { transactions: txList, error: buildError } = await buildRes.json()
      if (buildError && (!txList || !txList.length)) {
        setExecuteError(buildError)
        setExecuting(false)
        return
      }
      if (!txList?.length) throw new Error('未返回交易數據')

      // 日誌：前端收到的每筆交易，方便排查錢包顯示異常
      txList.forEach((tx: { to?: string; data?: string; value?: string; gasLimit?: string; chainId?: string; label?: string }, idx: number) => {
        console.log(`[AggregationPage] 第 ${idx + 1}/${txList.length} 筆交易(將送錢包):`, {
          label: tx.label,
          chainId: tx.chainId,
          to: tx.to?.slice(0, 14) + '...',
          value: tx.value,
          dataLength: tx.data?.length ?? 0,
          dataPreview: tx.data?.slice(0, 66) + ((tx.data?.length ?? 0) > 66 ? '...' : ''),
        })
      })

      const total = txList.length
      const collectedHashes: string[] = []
      const collectedInfos: { hash: string; chainId: string }[] = []
      for (let i = 0; i < txList.length; i++) {
        const tx = txList[i]
        const chainIdNum = parseInt(tx.chainId, 10)

        setStepMessage(total > 1 ? `第 ${i + 1}/${total} 筆，請在錢包中切換到本筆交易所在鏈並簽名` : '請在錢包中切換到本筆交易所在鏈（若需要）')
        await humanDelay(BEFORE_SIGN_MIN_MS, BEFORE_SIGN_MAX_MS)

        if (switchChainAsync) {
          try {
            await switchChainAsync({ chainId: chainIdNum })
          } catch (e) {
            setExecuting(false)
            setExecuteError('請在錢包中切換到本筆交易所在鏈後重試')
            return
          }
        }

        setStepMessage(total > 1 ? `第 ${i + 1}/${total} 筆，請在錢包中確認簽名` : '請在錢包中確認簽名')
        const txPayload = {
          to: tx.to,
          data: tx.data || '0x',
          value: String(tx.value ?? '0'),
          gasLimit: String(tx.gasLimit ?? tx.gas ?? '21000'),
        }
        console.log(`[AggregationPage] 送出第 ${i + 1}/${total} 筆至錢包:`, tx.label, 'value=', txPayload.value, 'dataLen=', txPayload.data.length)
        const result = await signAndSendTransaction(txPayload, chainIdNum)

        if (!result.success) {
          setExecuting(false)
          setStepMessage('')
          setExecuteError(result.error || '簽名或發送失敗')
          return
        }

        setSubmittedTxHashes(prev => [...prev, result.txHash!])
        collectedHashes.push(result.txHash!)
        collectedInfos.push({ hash: result.txHash!, chainId: String(tx.chainId) })
        setSubmittedTxInfos(collectedInfos)
        setStepMessage(total > 1 ? `第 ${i + 1}/${total} 筆已提交，TxHash: ${result.txHash!.slice(0, 10)}...` : '已提交，等待區塊確認...')
        if (i < txList.length - 1) {
          await humanDelay(2000, 4500)
        }
      }

      if (total > 1) {
        setExecuting(false)
        setExecuteSuccess(
          `已提交 ${total} 筆歸集交易。\n${collectedHashes.map((h, idx) => `第 ${idx + 1} 筆: ${h}`).join('\n')}\n請在錢包或區塊鏈瀏覽器確認上鏈狀態。`
        )
      }
      if (total === 1) {
        setStepMessage('等待區塊確認...')
      }
    } catch (error) {
      console.error('Execution failed:', error)
      setExecuting(false)
      setStepMessage('')
      setExecuteError(error instanceof Error ? error.message : '歸集失敗，請重試')
    }
  }

  if (!isConnected) {
    return (
      <div className="min-h-screen bg-[#0b0f10] text-white flex items-center justify-center">
        <div className="text-center">
          <h1 className="text-4xl font-bold mb-8 bg-gradient-to-r from-blue-400 to-emerald-400 bg-clip-text text-transparent">
            一鍵歸集資產
          </h1>
          <p className="text-white/70 mb-8">連接您的錢包開始歸集所有鏈上資產</p>
          <WalletConnect />
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-[#0b0f10] text-white">
      <div className="max-w-4xl mx-auto px-4 py-8">
        <header className="text-center mb-8">
          <h1 className="text-4xl font-bold mb-4 bg-gradient-to-r from-blue-400 to-emerald-400 bg-clip-text text-transparent">
            一鍵歸集資產
          </h1>
          <div className="flex justify-center mb-4">
            <WalletConnect />
          </div>
        </header>

        <div className="bg-white/5 rounded-xl p-6 mb-6">
          <h2 className="text-xl font-semibold mb-4">選擇目標鏈與代幣</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium mb-2">目標鏈</label>
              <select
                value={selectedChain.id}
                onChange={(e) => {
                  const chain = TARGET_CHAINS.find(c => c.id === e.target.value)
                  if (chain) setSelectedChain(chain)
                }}
                className="w-full px-4 py-3 bg-white/20 border-2 border-blue-400/50 rounded-lg text-white font-medium focus:outline-none focus:border-blue-400 focus:bg-white/25 transition-all duration-200 cursor-pointer hover:bg-white/25"
              >
                {TARGET_CHAINS.map(chain => (
                  <option key={chain.id} value={chain.id} className="bg-white text-black">
                    {chain.name} ({chain.symbol})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium mb-2">目標代幣</label>
              <select
                value={targetToken}
                onChange={(e) => setTargetToken(e.target.value)}
                className="w-full px-4 py-3 bg-white/20 border-2 border-emerald-400/50 rounded-lg text-white font-medium focus:outline-none focus:border-emerald-400 focus:bg-white/25 transition-all duration-200 cursor-pointer hover:bg-white/25"
              >
                <option value="ETH" className="bg-white text-black">ETH</option>
                <option value="USDC" className="bg-white text-black">USDC</option>
                <option value="USDT" className="bg-white text-black">USDT</option>
              </select>
            </div>
          </div>
        </div>

        <div className="bg-white/5 rounded-xl p-6 mb-6">
          <div className="flex justify-between items-center mb-4">
            <h2 className="text-xl font-semibold">您的資產</h2>
            <button
              onClick={() => fetchAssets()}
              disabled={loading}
              className="flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-lg bg-white/10 hover:bg-white/20 text-white transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              title="持倉有變動時可手動刷新，再重新獲取報價"
            >
              <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
              </svg>
              {loading ? '刷新中...' : '刷新持倉'}
            </button>
          </div>
          {assetError && (
            <div className="mb-4 text-red-400 bg-red-900/20 p-3 rounded">
              {assetError}
            </div>
          )}
          {loading ? (
            <LoadingState />
          ) : assets.length === 0 ? (
            <div className="text-center py-8 text-white/50">
              <p>未找到任何資產，請重新連接錢包</p>
            </div>
          ) : (
            <div className="space-y-4 max-h-96 overflow-y-auto">
              {/* select-all control + display selected total */}
              <div className="flex justify-between items-center mb-2">
                <button
                  className="text-sm text-blue-400 underline"
                  onClick={() => {
                    const anyUnselected = assets.some(a => !selectedMap[`${a.chain}-${a.address}`])
                    const newMap: Record<string, boolean> = {}
                    assets.forEach(a => {
                      newMap[`${a.chain}-${a.address}`] = anyUnselected
                    })
                    setSelectedMap(newMap)
                  }}
                >
                  {assets.some(a => !selectedMap[`${a.chain}-${a.address}`]) ? '全選' : '取消全選'}
                </button>
                <div className="text-sm text-white/50">
                  已選資產價值: ${selectedTotalUsd.toFixed(2)}
                </div>
              </div>

              {Object.keys(
                assets.reduce((acc, asset) => {
                  acc[asset.chain] = true
                  return acc
                }, {} as Record<string, boolean>)
              ).map(chainName => {
                const chainAssets = assets.filter(a => a.chain === chainName)
                const chainTotal = chainAssets.reduce((sum, asset) => sum + asset.usdValue, 0)
                const allSelected = chainAssets.every(a => selectedMap[`${a.chain}-${a.address}`])

                return (
                  <div key={chainName} className="border border-white/10 rounded-lg overflow-hidden">
                    <div className="bg-gradient-to-r from-blue-500/20 to-purple-500/20 px-4 py-3 border-b border-white/10">
                      <div className="flex justify-between items-center">
                        <div className="flex items-center gap-2">
                          <input
                            type="checkbox"
                            checked={allSelected}
                            onChange={() => {
                              const newMap = { ...selectedMap }
                              chainAssets.forEach(a => {
                                newMap[`${a.chain}-${a.address}`] = !allSelected
                              })
                              setSelectedMap(newMap)
                            }}
                          />
                          <h3 className="font-semibold text-lg text-white">{chainName}</h3>
                        </div>
                        <div className="text-right">
                          <div className="font-medium text-emerald-400">${chainTotal.toFixed(2)}</div>
                          <div className="text-white/50 text-xs">{chainAssets.length} 個資產</div>
                        </div>
                      </div>
                    </div>

                    <div className="space-y-2 p-4 bg-white/2">
                      {chainAssets.map((asset, idx) => {
                        const key = `${asset.chain}-${asset.address}`
                        const checked = !!selectedMap[key]
                        return (
                          <div key={idx} className="flex justify-between items-center p-3 bg-white/5 rounded-lg hover:bg-white/10 transition-colors duration-200">
                            <div className="flex items-center gap-2">
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={() => {
                                  setSelectedMap(prev => ({ ...prev, [key]: !checked }))
                                }}
                              />
                              <div>
                                <span className="font-medium text-white">{asset.symbol || 'Unknown'}</span>
                                <span className="text-white/40 ml-2 text-sm">{(asset.address || '').slice(0, 6)}...{(asset.address || '').slice(-4)}</span>
                              </div>
                            </div>
                            <div className="text-right">
                              <div className="font-medium text-white">{parseFloat(asset.balance || '0').toFixed(4)}</div>
                              <div className="text-white/50 text-sm">${(typeof asset.usdValue === 'number' ? asset.usdValue : 0).toFixed(2)}</div>
                            </div>
                          </div>
                        )
                      })}
                    </div>
                  </div>
                )
              })}

              {/* Total Summary */}
              {selectedAssets.length > 0 && (
                <div className="mt-4 pt-4 border-t border-white/20">
                  <div className="flex justify-between items-center p-4 bg-gradient-to-r from-emerald-500/10 to-blue-500/10 rounded-lg border border-white/10">
                    <span className="text-lg font-semibold">選中資產總值</span>
                    <span className="text-2xl font-bold text-transparent bg-gradient-to-r from-emerald-400 to-blue-400 bg-clip-text">
                      ${selectedTotalUsd.toFixed(2)}
                    </span>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        <div className="text-center mb-6">
          <button
            onClick={getQuotes}
            disabled={simulating || !selectedAssets.length}
            className="px-8 py-3 bg-gradient-to-r from-green-600 to-blue-600 hover:from-green-700 hover:to-blue-700 disabled:opacity-50 disabled:cursor-not-allowed text-white rounded-lg font-medium transition-all duration-200"
          >
            {simulating ? '計算中...' : '獲取報價'}
          </button>
        </div>

        {quotes.length > 0 && (
          <div className="bg-white/5 rounded-xl p-6 mb-6">
            <h2 className="text-xl font-semibold mb-4">歸集預覽</h2>
            <div className="space-y-3 mb-4">
              {quotes.map((quote, index) => (
                <div key={index} className="flex justify-between items-center p-3 bg-white/5 rounded-lg">
                  <div>
                    <span>{quote.fromToken} → {quote.toToken}</span>
                  </div>
                  <div className="text-right">
                    <div>
                      {parseFloat(quote.expectedOutput).toFixed(4)} {quote.toToken}
                      {quote.expectedUsd !== undefined && (
                        <span className="text-white/50 ml-2">(${quote.expectedUsd.toFixed(2)})</span>
                      )}
                    </div>
                    <div className="text-white/50 text-sm">Gas: {quote.gasFee}</div>
                  </div>
                </div>
              ))}
            </div>
            <div className="border-t border-white/10 pt-4">
              {gasReserveNote && (
                <p className="text-white/50 text-sm mb-2">{gasReserveNote}</p>
              )}
              {aggregationScopeNote && (
                <p className="text-amber-300/90 text-sm mb-2">{aggregationScopeNote}</p>
              )}
              <div className="flex justify-between text-lg font-semibold">
                <span>總計預期獲得:</span>
                <span>
                  {totalExpected.toFixed(4)} {targetToken}
                  {totalUsd > 0 && (
                    <span className="text-white/50 ml-2">(≈ ${totalUsd.toFixed(2)})</span>
                  )}
                </span>
              </div>
              <div className="flex justify-between text-white/70 mt-2">
                <span>預計Gas費:</span>
                <span>${totalGas.toFixed(2)}</span>
              </div>
            </div>
          </div>
        )}

        {quotes.length > 0 && executeSectionReady && (
          <div className="text-center space-y-3">
            <p className="text-white/60 text-sm">請確認上方歸集預覽與目標鏈無誤後再執行</p>
            <label className="flex items-center justify-center gap-2 cursor-pointer select-none text-white/90">
              <input
                type="checkbox"
                checked={confirmChecked}
                onChange={(e) => setConfirmChecked(e.target.checked)}
                className="w-4 h-4 rounded border-white/40 bg-white/10 text-emerald-500 focus:ring-emerald-400"
              />
              <span>我已確認歸集內容與目標鏈</span>
            </label>
            {stepMessage && (
              <p className="text-blue-300 text-sm font-medium">{stepMessage}</p>
            )}
            {executeError && (
              <div className="text-red-400 bg-red-900/20 px-4 py-2 rounded-lg text-sm">
                {executeError}
              </div>
            )}
            {executeSuccess && (
              <div className="text-emerald-400 bg-emerald-900/20 px-4 py-2 rounded-lg text-sm break-all">
                {executeSuccess}
              </div>
            )}
            <button
              onClick={executeAggregation}
              disabled={!confirmChecked || executing || txPending || isConfirming}
              className="px-8 py-3 bg-gradient-to-r from-orange-600 to-red-600 hover:from-orange-700 hover:to-red-700 disabled:opacity-50 disabled:cursor-not-allowed text-white rounded-lg font-medium transition-all duration-200 transform hover:scale-105"
            >
              {executing && !txHash
                ? (stepMessage || '準備交易...')
                : txPending
                  ? '請在錢包中簽名...'
                  : isConfirming
                    ? '等待上鏈確認...'
                    : '執行歸集'}
            </button>
          </div>
        )}

        {/* 跨鏈狀態查詢 */}
        <div className="bg-white/5 rounded-xl p-6 mb-6">
          <h2 className="text-xl font-semibold mb-4">跨鏈狀態查詢</h2>
          <p className="text-white/60 text-sm mb-4">
            輸入源鏈交易 Hash 可查詢 OKX 跨鏈兌換進度（僅跨鏈交易有紀錄；同鏈交易會顯示未查到）
          </p>
          <div className="flex flex-wrap gap-3 mb-4">
            <input
              type="text"
              placeholder="源鏈 TxHash (0x...)"
              value={crossChainQueryHash}
              onChange={(e) => setCrossChainQueryHash(e.target.value)}
              className="flex-1 min-w-[200px] px-4 py-2 rounded-lg bg-white/10 border border-white/20 text-white placeholder-white/40 focus:outline-none focus:border-blue-400"
            />
            <select
              value={crossChainQueryChainId}
              onChange={(e) => setCrossChainQueryChainId(e.target.value)}
              className="px-4 py-2 rounded-lg bg-white/10 border border-white/20 text-white focus:outline-none focus:border-blue-400"
            >
              <option value="" className="bg-gray-800">選擇源鏈（可選）</option>
              {TARGET_CHAINS.map((c) => (
                <option key={c.id} value={c.id} className="bg-gray-800">{c.name}</option>
              ))}
            </select>
            <button
              onClick={queryCrossChainStatus}
              disabled={crossChainStatusLoading || !crossChainQueryHash.trim()}
              className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white font-medium"
            >
              {crossChainStatusLoading ? '查詢中...' : '查詢'}
            </button>
          </div>
          {submittedTxInfos.length > 0 && (
            <div className="flex flex-wrap gap-2 mb-4">
              {submittedTxInfos.map((info, idx) => (
                <button
                  key={info.hash}
                  onClick={() => {
                    setCrossChainQueryHash(info.hash)
                    setCrossChainQueryChainId(info.chainId)
                  }}
                  className="text-sm px-3 py-1 rounded bg-white/10 hover:bg-white/20 text-blue-300"
                >
                  第 {idx + 1} 筆
                </button>
              ))}
            </div>
          )}
          {crossChainStatus && (
            <div className="p-4 rounded-lg bg-white/5 border border-white/10 space-y-2">
              {!crossChainStatus.found ? (
                <p className="text-white/70">{crossChainStatus.message || '未查到跨鏈記錄（可能為同鏈交易或尚在處理中）'}</p>
              ) : (
                <>
                  <div className="flex items-center gap-2">
                    <span className="text-white/60">狀態:</span>
                    <span className={
                      crossChainStatus.status === 'SUCCESS' ? 'text-emerald-400 font-medium' :
                      crossChainStatus.status === 'FAILURE' ? 'text-red-400 font-medium' :
                      'text-amber-400 font-medium'
                    }>
                      {crossChainStatus.status === 'SUCCESS' ? '跨鏈成功' :
                       crossChainStatus.status === 'FAILURE' ? '跨鏈失敗' :
                       '跨鏈處理中'}
                    </span>
                    {crossChainStatus.detailStatus && (
                      <span className="text-white/50 text-sm">({crossChainStatus.detailStatus})</span>
                    )}
                  </div>
                  {crossChainStatus.errorMsg && (
                    <p className="text-red-400/90 text-sm">錯誤: {crossChainStatus.errorMsg}</p>
                  )}
                  {crossChainStatus.toTxHash && (
                    <p className="text-white/70 text-sm">
                      目標鏈 TxHash:{' '}
                      <a
                        href={`${EXPLORER_BY_CHAIN[crossChainStatus.toChainId || '1'] || 'https://etherscan.io'}/tx/${crossChainStatus.toTxHash}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-blue-400 hover:underline"
                      >
                        {crossChainStatus.toTxHash.slice(0, 18)}...
                      </a>
                    </p>
                  )}
                  {(crossChainStatus.sourceChainGasfee || crossChainStatus.destinationChainGasfee) && (
                    <p className="text-white/50 text-sm">
                      Gas: 源鏈 {crossChainStatus.sourceChainGasfee ?? '--'} / 目標鏈 {crossChainStatus.destinationChainGasfee ?? '--'}
                      {crossChainStatus.crossChainFee?.amount && ` | 跨鏈費 ${crossChainStatus.crossChainFee.amount} ${crossChainStatus.crossChainFee.symbol ?? ''}`}
                    </p>
                  )}
                </>
              )}
            </div>
          )}
        </div>
        {quotes.length > 0 && !executeSectionReady && (
          <div className="text-center py-4 text-white/50 text-sm">
            正在載入執行選項，請稍候...
          </div>
        )}

        <AggregationAnimation
          isActive={executing}
          onComplete={() => setExecuting(false)}
        />
      </div>
    </div>
  )
}