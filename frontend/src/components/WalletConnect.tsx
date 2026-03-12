import { useAccount, useDisconnect, useConnect } from 'wagmi'

export function WalletConnect() {
  const { address, isConnected } = useAccount()
  const { disconnect } = useDisconnect()
  const { connect, connectors, error } = useConnect()

  const handleConnect = () => {
    console.log('WalletConnect.handleConnect called, connectors:', connectors)
    // prefer injected connector (MetaMask / OKX extension)
    let connector = connectors.find(c => c.id === 'injected')
    if (!connector) connector = connectors[0]
    if (connector) {
      connect({ connector })
    } else {
      alert('No wallet connectors available. Please install a web3 wallet.')
    }
  }

  if (isConnected) {
    return (
      <div className="flex items-center gap-4">
        <span className="text-sm text-white/70">
          {address?.slice(0, 6)}...{address?.slice(-4)}
        </span>
        <button
          onClick={() => disconnect()}
          className="px-4 py-2 bg-red-600 hover:bg-red-700 text-white rounded-lg text-sm font-medium transition-colors"
        >
          Disconnect
        </button>
      </div>
    )
  }

  return (
    <button
      onClick={handleConnect}
      className="px-6 py-3 bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-700 hover:to-purple-700 text-white rounded-lg font-medium transition-all duration-200 transform hover:scale-105"
    >
      Connect Wallet
    </button>
  )
}