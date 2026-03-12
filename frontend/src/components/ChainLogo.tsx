import { useState } from 'react';

interface ChainLogoProps {
  icon?: string;
  name: string;
  className?: string;
}

const CHAIN_LOGO_URL: Record<string, string> = {
  ethereum: 'https://icons.llama.fi/ethereum.png',
  bsc: 'https://icons.llama.fi/bsc.png',
  polygon: 'https://icons.llama.fi/polygon.png',
  arbitrum: 'https://icons.llama.fi/arbitrum.png',
  optimism: 'https://icons.llama.fi/optimism.png',
  base: 'https://icons.llama.fi/base.png',
  avalanche: 'https://icons.llama.fi/avalanche.png',
  linea: 'https://icons.llama.fi/linea.png',
  zksync: 'https://icons.llama.fi/zksync.png',
  scroll: 'https://icons.llama.fi/scroll.png',
  mantle: 'https://icons.llama.fi/mantle.png',
  fantom: 'https://icons.llama.fi/fantom.png',
  blast: 'https://icons.llama.fi/blast.png',
  cronos: 'https://icons.llama.fi/cronos.png',
  solana: 'https://icons.llama.fi/solana.png',
};

function getInitial(name: string): string {
  const first = name.trim().split(/\s+/)[0];
  return (first?.[0] ?? '?').toUpperCase();
}

export function ChainLogo({ icon, name, className = 'w-8 h-8' }: ChainLogoProps) {
  const [imgFailed, setImgFailed] = useState(false);
  const src = icon ? CHAIN_LOGO_URL[icon] : null;
  const showFallback = !src || imgFailed;

  return (
    <div
      className={`rounded-full bg-white/10 flex items-center justify-center overflow-hidden shrink-0 ${className}`}
      title={name}
    >
      {src && !imgFailed ? (
        <img
          src={src}
          alt=""
          className="w-full h-full object-cover"
          onError={() => setImgFailed(true)}
        />
      ) : null}
      {showFallback && (
        <span className="text-sm font-medium text-white/80">{getInitial(name)}</span>
      )}
    </div>
  );
}
