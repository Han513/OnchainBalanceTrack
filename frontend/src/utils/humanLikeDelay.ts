/**
 * 人性化延遲工具 - 模擬真人操作間隔，降低女巫/機器人判斷風險
 */

/** 隨機延遲 [minMs, maxMs] 毫秒 */
export function humanDelay(minMs: number, maxMs: number): Promise<void> {
  const ms = Math.floor(Math.random() * (maxMs - minMs + 1)) + minMs
  return new Promise((resolve) => setTimeout(resolve, ms))
}

/** 模擬「閱讀報價」的等待時間（秒） */
export const READING_MIN_MS = 2000
export const READING_MAX_MS = 5500

/** 點擊「執行」後到真正發請求的短暫停頓（毫秒） */
export const BEFORE_REQUEST_MIN_MS = 400
export const BEFORE_REQUEST_MAX_MS = 1200

/** 拿到 build-transaction 後到彈出錢包前的停頓（毫秒） */
export const BEFORE_SIGN_MIN_MS = 600
export const BEFORE_SIGN_MAX_MS = 1800
