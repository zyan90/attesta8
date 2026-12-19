// The few facts from the Attesta Testnet recording that the Simulate page needs in the browser, so visitors do not
// download the whole recording. lib/demo/demo.test.ts checks every value against attesta-testnet.json.
import type { Hex } from './format.ts';

export const FACTS = {
  chain: { id: 31337, name: 'Attesta Testnet' },
  registry: '0xa513e6e4b8f2a923d98304ec87f64353c4d5c853',
  marketplace: '0xf39fd6e51aad88f6f4ce6ab8827279cfffb92266',
  buyer: '0x23618e81e3f5cdf7f54c3d65f7fbc0abf5b21e8f',
  agent: '0x14dc79964da2c08b23698b3d3cc7ca32193d9955',
  /** the time of the recording's last block; visitor rentals start after it */
  headTimestamp: 1797742266,
  /** the H100 node the recording registered (registerNode's argument) */
  node: {
    agent: '0x14dC79964da2C08b23698B3D3cc7Ca32193d9955',
    marketId: 1,
    uuidSetHash: '0xf9a6b0966e509964622765841390350513e85a0fb47f05688edb7989cdaed81b',
    modelHash: '0x8443435b6b9b115bcf8d6f3942edb35cf14fb59debab50c6881fe17b65f77c5b',
    gpuCount: 1,
    vramMib: 81920,
    priceMicroPerHour: '2000000',
    nonce: 0,
  },
  /** the recorded rentals and the transaction in which the real contracts stored each verdict */
  scenarios: [
    { id: 'honest', title: 'Honest provider', verdictTx: '0x884df2da884cf59ce277109445ab0cd65c58845ca4998c5ac5ebb43312203ab6' },
    { id: 'overcharge', title: 'Provider overcharges', verdictTx: '0x081d949695ba3711cb07b535532a51e037be4f940ee6c1a68f103b08d6ea2856' },
    { id: 'gpu-swap', title: 'Provider swaps the GPU', verdictTx: '0x5ce4ff6adcc2721c2b640ff6893cd67ef09ecdd2de08d3bb68a339f35be1ba62' },
    { id: 'no-buyer-report', title: 'Buyer never reports', verdictTx: '0xcd32f5ad2bbb784bc5daa965f3f56038be6e4a762bfef1c538056f05f2e411fd' },
  ],
} as const satisfies {
  chain: { id: number; name: string };
  registry: Hex;
  marketplace: Hex;
  buyer: Hex;
  agent: Hex;
  headTimestamp: number;
  node: Record<string, string | number>;
  scenarios: readonly { id: string; title: string; verdictTx: Hex }[];
};

/** Names for the addresses a visitor rental uses. */
export const FACT_LABEL: Record<string, string> = {
  [FACTS.registry]: 'AttestaRegistry',
  [FACTS.marketplace]: 'Deployer and marketplace',
  [FACTS.buyer]: 'Buyer',
  [FACTS.agent]: 'Provider agent',
};
