import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { WagmiProvider, createConfig, http } from 'wagmi'
import { mainnet, arbitrum, base, optimism, polygon, bsc } from 'wagmi/chains'
import { walletConnect, injected, coinbaseWallet, metaMask } from 'wagmi/connectors'
import { createWeb3Modal } from '@web3modal/wagmi/react'

const queryClient = new QueryClient()

// TODO: Replace with your WalletConnect project ID from https://cloud.walletconnect.com/
const projectId = process.env.REACT_APP_WALLETCONNECT_ID || 'your-project-id'

const metadata = {
  name: 'HanGit Onchain Balance Tracker',
  description: 'Track and aggregate your onchain assets',
  url: 'https://hangit.com',
  icons: ['https://walletconnect.com/walletconnect-logo.png'],
}

const config = createConfig({
  chains: [mainnet, arbitrum, base, optimism, polygon, bsc],
  connectors: [
    walletConnect({ projectId, metadata, showQrModal: false }),
    injected({ shimDisconnect: true }),
    coinbaseWallet({
      appName: metadata.name,
      appLogoUrl: metadata.icons[0],
    }),
    metaMask(),
  ],
  transports: {
    [mainnet.id]: http(),
    [arbitrum.id]: http(),
    [base.id]: http(),
    [optimism.id]: http(),
    [polygon.id]: http(),
    [bsc.id]: http(),
  },
})

// only initialize Web3Modal if we have a valid projectId
export const modalEnabled = !!projectId
if (modalEnabled) {
  createWeb3Modal({
    wagmiConfig: config,
    projectId,
    enableAnalytics: true,
    enableOnramp: true,
  })
} else {
  console.warn('[Web3Provider] Web3Modal not initialized - WalletConnect features disabled')
}

export function Web3Provider({ children }: { children: React.ReactNode }) {
  return (
    <WagmiProvider config={config}>
      <QueryClientProvider client={queryClient}>
        {children}
      </QueryClientProvider>
    </WagmiProvider>
  )
}