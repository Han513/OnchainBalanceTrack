import { useState, type FormEvent } from 'react';

const EVM_REGEX = /^0x[a-fA-F0-9]{40}$/;
const MAX_ADDRESSES = 100;

function parseAddresses(text: string): { valid: string[]; invalid: string[]; truncated: boolean } {
  const raw = text
    .split(/[\n,]+/)
    .map((s) => s.trim())
    .filter(Boolean);
  const unique = [...new Set(raw)];
  const valid: string[] = [];
  const invalid: string[] = [];
  for (const v of unique) {
    if (EVM_REGEX.test(v)) valid.push(v);
    else invalid.push(v);
  }
  const truncated = valid.length > MAX_ADDRESSES;
  const validSlice = valid.slice(0, MAX_ADDRESSES);
  return { valid: validSlice, invalid, truncated };
}

/** 依逗號/換行動態計算目前有效地址數（去重後，最多算到 100） */
function countAddresses(text: string): number {
  const raw = text
    .split(/[\n,]+/)
    .map((s) => s.trim())
    .filter(Boolean);
  const unique = [...new Set(raw)];
  let count = 0;
  for (const v of unique) {
    if (EVM_REGEX.test(v)) {
      count += 1;
      if (count >= MAX_ADDRESSES) return MAX_ADDRESSES;
    }
  }
  return count;
}

interface AddressInputProps {
  onSubmit: (addresses: string[]) => void;
  loading: boolean;
  error: string | null;
}

export function AddressInput({ onSubmit, loading, error }: AddressInputProps) {
  const [value, setValue] = useState('');
  const [localError, setLocalError] = useState<string | null>(null);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    const trimmed = value.trim();
    if (!trimmed) {
      setLocalError('請輸入至少一個錢包地址');
      return;
    }
    const { valid, invalid, truncated } = parseAddresses(trimmed);
    if (valid.length === 0) {
      setLocalError('請輸入有效的 EVM 地址 (0x 開頭 40 字元)，多個請用逗號或換行分隔');
      return;
    }
    if (invalid.length > 0 && valid.length > 0) {
      setLocalError(`已略過 ${invalid.length} 個無效地址，僅查詢 ${valid.length} 個有效地址`);
    }
    if (truncated) {
      setLocalError(`最多支援 ${MAX_ADDRESSES} 個地址，已取前 ${MAX_ADDRESSES} 個`);
    }
    onSubmit(valid);
  };

  const displayError = localError ?? error;
  const addressCount = countAddresses(value);

  return (
    <form onSubmit={handleSubmit} className="w-full max-w-2xl mx-auto">
      <div className="flex flex-col gap-3">
        <div className="relative">
          <textarea
            value={value}
            onChange={(e) => setValue(e.target.value)}
            placeholder="輸入 EVM 錢包地址，多個請用逗號或換行分隔（最多 100 個）"
            rows={4}
            className="w-full px-4 py-3 pr-16 rounded-xl bg-white/5 border border-white/10 text-white placeholder:text-white/40 focus:outline-none focus:ring-2 focus:ring-emerald-500/50 focus:border-emerald-500/50 transition resize-y min-h-[100px]"
            disabled={loading}
            autoComplete="off"
          />
          <span
            className="absolute top-3 right-3 text-sm tabular-nums text-white/50"
            aria-live="polite"
          >
            {addressCount}/{MAX_ADDRESSES}
          </span>
        </div>
        <div className="flex flex-col sm:flex-row sm:items-center gap-2">
          <button
            type="submit"
            disabled={loading}
            className="px-6 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 disabled:cursor-not-allowed font-medium text-white transition"
          >
            {loading ? '查詢中…' : '查詢餘額'}
          </button>
          <p className="text-white/40 text-sm">
            支援單一或批次查詢，以逗號或換行分隔，最多 {MAX_ADDRESSES} 個地址
          </p>
        </div>
      </div>
      {displayError && (
        <p className="mt-2 text-sm text-red-400" role="alert">
          {displayError}
        </p>
      )}
    </form>
  );
}
