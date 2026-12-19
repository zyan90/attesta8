// keccak256 helpers for values the contracts read. Offchain copies keep the sha256 canonical-JSON
// scheme in signing.ts; nothing here replaces it.
import { encodeAbiParameters, keccak256, stringToHex } from 'viem';
import { POLICY_ABI, REPORT_ABI, type Bytes32, type Policy, type Report } from './onchain.ts';

/** keccak256 of the lowercased, trimmed nvidia-smi name. */
export const modelHash = (nvidiaSmiName: string): Bytes32 => keccak256(stringToHex(nvidiaSmiName.trim().toLowerCase()));

/** keccak256 of the GPU UUIDs sorted and joined by "\n". */
export function uuidSetHash(uuids: readonly string[]): Bytes32 {
  if (!uuids.length) throw new Error('uuidSetHash needs at least one GPU UUID');
  return keccak256(stringToHex([...uuids].sort().join('\n')));
}

/** jobKey = keccak256(abi.encode(marketId, jobId, segment)). */
export const jobKey = (marketId: number, jobId: Bytes32, segment: number): Bytes32 =>
  keccak256(encodeAbiParameters([{ type: 'uint32' }, { type: 'bytes32' }, { type: 'uint8' }], [marketId, jobId, segment]));

export const encodeReport = (r: Report): Bytes32 => encodeAbiParameters([REPORT_ABI], [r]);

/** The commit digest: keccak256(abi.encode(Report)); the random salt inside the report hides it until reveal. */
export const reportDigest = (r: Report): Bytes32 => keccak256(encodeReport(r));

/** Emitted in PolicySet so anyone can check the policy a job bound. */
export const policyHash = (p: Policy): Bytes32 => keccak256(encodeAbiParameters([POLICY_ABI], [p]));
