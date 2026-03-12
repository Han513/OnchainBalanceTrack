// Security utilities for aggregation
export class AggregationSecurity {
  // Add random delays to simulate human behavior
  static async addHumanDelay(minMs: number = 500, maxMs: number = 2000): Promise<void> {
    const delay = Math.random() * (maxMs - minMs) + minMs;
    await new Promise(resolve => setTimeout(resolve, delay));
  }

  // Validate contract addresses against known malicious contracts
  static isSafeContract(contractAddress: string): boolean {
    // In production, check against blacklists like OpenSea, etc.
    // For now, basic validation
    if (!contractAddress || contractAddress.length !== 42) return false;
    if (!contractAddress.startsWith('0x')) return false;

    // Add known malicious contract checks here
    const maliciousContracts = [
      '0x0000000000000000000000000000000000000000', // Zero address
      // Add more known malicious contracts
    ];

    return !maliciousContracts.includes(contractAddress.toLowerCase());
  }

  // Check if transaction looks like a bot transaction
  static isHumanLikeTransaction(txData: any): boolean {
    // Check for patterns that indicate bot behavior
    // - Too many transactions in short time
    // - Identical gas prices
    // - Predictable timing

    // For now, always return true (implement proper checks)
    return true;
  }

  // Generate random gas price variation
  static randomizeGasPrice(baseGasPrice: number): number {
    const variation = (Math.random() - 0.5) * 0.1; // ±5% variation
    return baseGasPrice * (1 + variation);
  }

  // Validate wallet connection security
  static validateWalletSecurity(walletType: string): boolean {
    const supportedWallets = ['metamask', 'okx', 'walletconnect', 'coinbase'];
    return supportedWallets.includes(walletType.toLowerCase());
  }
}