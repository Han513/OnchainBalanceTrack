export function LoadingState() {
  return (
    <div className="flex flex-col items-center justify-center py-16 gap-4">
      <div className="w-12 h-12 border-4 border-emerald-500/30 border-t-emerald-500 rounded-full animate-spin" />
      <p className="text-white/70">正在查詢鏈上餘額…</p>
      <p className="text-sm text-white/50">正在透過 OKX 查詢餘額…</p>
    </div>
  );
}
