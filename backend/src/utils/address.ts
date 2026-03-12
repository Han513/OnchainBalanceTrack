import type { AddressType } from '../types.js';

const EVM_REGEX = /^0x[a-fA-F0-9]{40}$/;
const SOLANA_REGEX = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;

export function getAddressType(address: string): AddressType {
  const trimmed = address.trim();
  if (EVM_REGEX.test(trimmed)) return 'evm';
  if (SOLANA_REGEX.test(trimmed)) return 'solana';
  return 'unknown';
}

export function isValidAddress(address: string): boolean {
  return getAddressType(address) !== 'unknown';
}
