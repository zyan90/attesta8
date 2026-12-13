// The onchain verifier protocol on Robinhood Chain (chain 4663). Display only: nothing on this site sends a
// transaction to these contracts. Addresses are copied from zyan90/attesta-verifier deployments/4663.json
// (deployed 2026-12-12, source verified on Sourcify); $ATTESTA from that repo's docs/FACTS.md.
import { robinhood } from './chain';

export const ATTESTA_TOKEN = '0x2a0296d585fc878ff7f64134ef49223702e1b468';

export const VERIFIER_CONTRACTS = [
  { name: 'AttestaRegistry', role: 'Commit-reveal and verdicts', address: '0xB2c9002fC057d5A7499b7402dB18DB44440b73C0' },
  { name: 'AttestaValidators', role: 'Seats and drand panels', address: '0xAE26B80AbA88B8B3580D4dA204396bD842CB9764' },
  { name: 'AttestaFees', role: '$ATTESTA verification fees', address: '0x3F46c7Ab4bf94312e0b6223a1764c36078AcDE6A' },
  { name: 'AttestaSubsidy', role: 'Fee subsidy vault', address: '0x52DB7bC46a2963FcD9D175EE4d285AcaF21cE766' },
  { name: 'AttestaTimelock', role: 'Governance delay', address: '0x298526Ac7ACECaBfbEdfcF9d37B4B57F3A9b8efb' },
] as const;

export const REGISTRY = VERIFIER_CONTRACTS[0].address;

export const explorerAddress = (a: string) => `${robinhood.blockExplorers.default.url}/address/${a}`;
export const shortAddress = (a: string) => `${a.slice(0, 6)}…${a.slice(-4)}`;
