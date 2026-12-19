# The verifier's compare twin, copied for the Simulate page

These files are copies from zyan90/attesta-verifier at commit 103cc7b. Only the import paths changed: `compare.ts` imports `./onchain.ts` instead of `@attesta/core/browser`.

| Here | Source |
|---|---|
| `onchain.ts` | `packages/core/src/onchain.ts` |
| `hashes.ts` | `packages/core/src/hashes.ts` |
| `report.ts` | `packages/core/src/report.ts` |
| `compare.ts` | `packages/verify/src/compare.ts` |
| `policy-v1.json` | `packages/core/policy/v1.json` |

`compare.ts` is the TypeScript twin of `Compare.sol`, the comparison `AttestaRegistry` runs when it stores a verdict. In the verifier repository's CI, it is checked against the contract on 5,000 seeded random cases (`CompareDiff.t.sol`) and on the shared vectors.

Here, `lib/demo/engine.test.ts` checks that it gives the same verdicts the real contracts stored in the Attesta Testnet recording.

To update: copy the files again from the commit you want, fix the import in `compare.ts`, update the commit above, and run `npm run test:demo`.
