import { useState } from 'react'
import { useAccount, useSendTransaction, useWaitForTransactionReceipt } from 'wagmi'

export interface TransactionData {
  to: string
  data: string
  value: string
  gasLimit: string
}

export interface TransactionResult {
  success: boolean
  txHash?: string
  error?: string
}

export function useAggregationTransaction() {
  const { address } = useAccount()
  const { sendTransactionAsync, isPending } = useSendTransaction()
  const [txHash, setTxHash] = useState<string>('')
  const [isLoading, setIsLoading] = useState(false)

  const { isLoading: isConfirming, isSuccess: isConfirmed } = useWaitForTransactionReceipt({
    hash: txHash ? (txHash as `0x${string}`) : undefined,
  })

  const signAndSendTransaction = async (
    txData: TransactionData,
    chainId?: number
  ): Promise<TransactionResult> => {
    try {
      if (!address) throw new Error('錢包未連接')

      setIsLoading(true)
      setTxHash('')
      const payload = {
        to: txData.to as `0x${string}`,
        data: (txData.data || '0x') as `0x${string}`,
        value: BigInt(txData.value || '0'),
        gas: BigInt(txData.gasLimit || '21000'),
        ...(chainId ? { chainId } : {}),
      }
      console.log('[useAggregationTransaction] 送交錢包 sign/send:', {
        to: txData.to?.slice(0, 18) + '...',
        value: txData.value,
        valueBigInt: payload.value.toString(),
        dataLength: txData.data?.length ?? 0,
        dataPreview: (txData.data || '0x').slice(0, 74) + '...',
        gasLimit: txData.gasLimit,
        chainId,
      })

      const hash = await sendTransactionAsync(payload)

      console.log('[useAggregationTransaction] Transaction sent:', hash)
      setTxHash(hash)
      return { success: true, txHash: hash }
    } catch (error) {
      console.error('[useAggregationTransaction] Error:', error)
      const raw = error instanceof Error ? error.message : String(error)
      const code = (error as { code?: number })?.code
      // 用戶在錢包中取消簽名：viem/錢包常用 code 4001 或訊息含 "User rejected" / "denied"
      const isUserReject =
        code === 4001 || /user\s+rejected|denied\s+request|用戶?\s*拒絕|取消/i.test(raw)
      const errorMessage = isUserReject ? '您已取消簽名' : raw
      return { success: false, error: errorMessage }
    } finally {
      setIsLoading(false)
    }
  }

  return {
    signAndSendTransaction,
    isPending: isPending || isLoading,
    isConfirming,
    isConfirmed,
    txHash,
  }
}