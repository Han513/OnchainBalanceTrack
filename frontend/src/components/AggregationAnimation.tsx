import { useState, useEffect } from 'react';

interface AggregationAnimationProps {
  isActive: boolean;
  onComplete?: () => void;
}

export function AggregationAnimation({ isActive, onComplete }: AggregationAnimationProps) {
  const [progress, setProgress] = useState(0);
  const [currentStep, setCurrentStep] = useState(0);

  const steps = [
    '連接錢包...',
    '分析資產...',
    '計算最佳路徑...',
    '模擬交易...',
    '準備廣播...',
    '歸集完成！'
  ];

  useEffect(() => {
    if (!isActive) {
      setProgress(0);
      setCurrentStep(0);
      return;
    }

    const interval = setInterval(() => {
      setProgress(prev => {
        const newProgress = prev + 2;
        if (newProgress >= 100) {
          clearInterval(interval);
          onComplete?.();
          return 100;
        }
        return newProgress;
      });
    }, 100);

    const stepInterval = setInterval(() => {
      setCurrentStep(prev => {
        const next = prev + 1;
        if (next >= steps.length - 1) {
          clearInterval(stepInterval);
          return steps.length - 1;
        }
        return next;
      });
    }, 800);

    return () => {
      clearInterval(interval);
      clearInterval(stepInterval);
    };
  }, [isActive, onComplete]);

  if (!isActive) return null;

  return (
    <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50">
      <div className="bg-white/10 rounded-2xl p-8 max-w-md w-full mx-4 text-center">
        <div className="mb-6">
          <div className="w-16 h-16 mx-auto mb-4 relative">
            <div className="w-full h-full border-4 border-blue-500/20 rounded-full"></div>
            <div
              className="absolute top-0 left-0 w-full h-full border-4 border-transparent border-t-blue-500 rounded-full animate-spin"
              style={{
                animation: progress < 100 ? 'spin 1s linear infinite' : 'none'
              }}
            ></div>
            {progress >= 100 && (
              <div className="absolute inset-0 flex items-center justify-center">
                <svg className="w-8 h-8 text-green-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                </svg>
              </div>
            )}
          </div>
          <h3 className="text-xl font-semibold text-white mb-2">
            {steps[currentStep]}
          </h3>
          <p className="text-white/70 text-sm">
            正在執行一鍵歸集，請稍候...
          </p>
        </div>

        <div className="w-full bg-white/20 rounded-full h-2 mb-4">
          <div
            className="bg-gradient-to-r from-blue-500 to-purple-500 h-2 rounded-full transition-all duration-300"
            style={{ width: `${progress}%` }}
          ></div>
        </div>

        <div className="text-white/50 text-sm">
          {progress.toFixed(0)}% 完成
        </div>
      </div>
    </div>
  );
}