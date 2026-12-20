import type { ReactNode } from 'react';
import Link from 'next/link';
import { BUILD_CONTRACTS as CONTRACTS, robinhood } from '@/lib/chain';
import { ATTESTA_TOKEN, VERIFIER_CONTRACTS, explorerAddress } from '@/lib/protocol';
import { SkuNames } from '@/lib/skus';
import { JobMin } from '@/components/JobMin';
import { TakeRate } from '@/components/TakeRate';

// The white paper on /docs. It describes only what runs today. Sources, re-read 2026-12-19:
// - marketplace, payments, panel, policy, screening: zyan90/attesta (src/config.ts, src/engine/market.ts,
//   src/domain/policy.ts, src/trust/ofac.ts) and GET /v1/config on the live API;
// - contracts: zyan90/attesta-verifier contracts/src (Constants.sol, AttestaValidators.sol, AttestaFees.sol,
//   AttestaSubsidy.sol) and their live values on chain 4663 (schedule(), params(), depositAmount(), seatCap());
// - $ATTESTA supply: that repo's scripts/check-facts.ts on mainnet;
// - agents: the live MCP tools/list (19 tools), /.well-known/agent-card.json and the MCP Registry entry.

type Block = (p: { id: string; children: ReactNode }) => ReactNode;

const SAFE = '0xFbee101eaaA71283c5Cc3ECd6274e34e91870AAf';

const FIELDS: [string, string][] = [
  ['gpu_uuid_set', 'the exact GPUs, by UUID'],
  ['gpu_model', 'the GPU model'],
  ['gpu_count', 'how many GPUs'],
  ['vram', 'memory, at least 95% of nominal'],
  ['throughput', 'measured dense FP16 throughput, at least the model’s floor (501.3 TFLOPS for H100 and H200, 99.12 for RTX 4090)'],
  ['output_hash', 'a hash of the job’s output'],
  ['billed_seconds', 'time billed, within 60 seconds or 2%, whichever is larger'],
  ['price', 'the price, within 0.001 USDG or 0.5%, whichever is larger'],
  ['uptime', 'uptime, at least 98%'],
  ['start_time', 'when the rental started, within 60 seconds'],
];

const FAILURE = [
  'A GPU attestation fails, a heartbeat is missed, a usage meter does not check out, or the panel drops below 2 of 3.',
  'Attesta’s executor pauses the job’s Timotheia streams within 15 seconds.',
  'The job moves to another provider, or it closes.',
  'The buyer cancels the paused streams and gets back every unvested USDG, including unused Attesta fee.',
];

export function WhitePaper({ Section, Sub }: { Section: Block; Sub: Block }) {
  return (
    <Section id="whitepaper">
      <Sub id="wp-vision">
        <p>
          Attesta is being built around a simple idea: compute infrastructure should be verifiable, and the economic activity built around it should be accountable.
        </p>
        <p>
          Our verifiers are a major part of that vision. By bringing together independently submitted buyer and provider measurements, onchain verdicts and eventually independent validator participation, we&apos;re working towards a system where compute delivery can be assessed through evidence rather than relying on trust in a single platform.
        </p>
        <p>
          But verification is only one part of where we want to take Attesta. The longer-term vision extends into compute finance, connecting stablecoin capital with productive GPU infrastructure through compute yield vaults. Capital could fund GPU reservations, inference operations and compute receivables, with returns tied to actual commercial activity rather than emissions or inflationary rewards.
        </p>
        <p>
          The bigger picture is an infrastructure layer where compute can be verified, financed and monetised with greater transparency. We want Attesta to sit at the intersection of DePIN, DeFi and AI compute, with verification as the foundation.
        </p>
      </Sub>

      <Sub id="wp-market">
        <p>
          Attesta is a GPU marketplace on {robinhood.name} (chain {robinhood.id}) built for AI agents and the people who run them. It sells <SkuNames /> time, from 1 to 8 GPUs per machine, billed in 15-minute intervals. A job costs at least <JobMin /> and at most $1,000.
        </p>
        <p>Supply comes in two trust classes:</p>
        <ul className="docs-list">
          <li>
            <code>aggregated</code>: pooled capacity from audited Akash providers, run by Attesta. Before a stream starts, every verifier seat re-reads the Akash lease and confirms the GPUs it found. A lost lease fails over to another audited provider. Attesta takes <TakeRate tier="aggregated" />.
          </li>
          <li>
            <code>bonded_attested</code>: direct GPU hosts who post a Timotheia (formerly Bull) bond (500 USDG for single-GPU machines, 2,000 USDG for multi-GPU machines). The host&apos;s agent proves which GPUs it has and what software they run before each job, heartbeats while the job runs, and signs a usage meter for every interval. A host without a valid bond is not listed. Attesta takes <TakeRate tier="bonded_attested" />. Hosts join on the <Link href="/providers">Providers</Link> page.
          </li>
        </ul>
        <p>
          Attesta&apos;s take is already inside every price shown. Agents rent through the API, MCP or the SDKs; people rent from the <Link href="/marketplace">Marketplace</Link> with their own wallet.
        </p>
      </Sub>

      <Sub id="wp-payments">
        <p>
          Jobs are paid in USDG through Timotheia Streams. The buyer&apos;s wallet opens one stream for Attesta&apos;s fee and one per 15-minute interval, and each provider stream pays the provider&apos;s payout wallet directly. Attesta never holds the money and never sends a transaction for the buyer: the API returns unsigned transactions and the buyer&apos;s wallet signs them.
        </p>
        <ul className="docs-list">
          <li>At most one interval is ever at risk: the next one is paid for only once the previous one holds up.</li>
          <li>Closing a job pauses its streams at once, and cancelling them returns every unvested USDG, including unused fee.</li>
          <li>
            Attesta&apos;s executor key can only pause and resume streams on the Timotheia Streams contract. It is held in a key vault whose policy allows nothing else, and it can never move a buyer&apos;s USDG.
          </li>
          <li>
            If a provision or an interval fails, what the buyer paid for it is recorded as a credit to its wallet and paid back in USDG from Attesta&apos;s treasury.
          </li>
          <li>
            The buyer pays only a little ETH on Robinhood Chain for gas (Timotheia charges no stream fee).
          </li>
        </ul>
      </Sub>

      <Sub id="wp-panel">
        <p>
          Every interval of every job is checked by a panel of three verifier seats. Seat 0 is Attesta, disclosed; seats 1 and 2 are for independent operators. An interval is released only with 2 of 3 votes, every vote is signed, and every vote is kept in the job&apos;s public receipt at <code>GET /v1/receipts/:id</code>, next to its streams, the GPU attestation and the signed usage meters.
        </p>
        <p>When something goes wrong:</p>
        <ol className="docs-list">
          {FAILURE.map((s) => (
            <li key={s}>{s}</li>
          ))}
        </ol>
      </Sub>

      <Sub id="wp-onchain">
        <p>
          AttestaRegistry turns a rental into an onchain verdict. The provider and the buyer each measure the same rental with their own agent and sign a report. Each posts a hash of its report onchain (a 10-minute commit window), then reveals it (a 10-minute reveal window). The registry compares the two reports field by field and stores the verdict: <code>match</code>, <code>mismatch</code> or <code>insufficient_evidence</code>, with a result for every field and which side deviated.
        </p>
        <p>A report has ten fields, compared under policy version 1:</p>
        <ul className="docs-list">
          {FIELDS.map(([f, t]) => (
            <li key={f}>
              <code>{f}</code>: {t}
            </li>
          ))}
        </ul>
        <p>
          <code>match</code> needs the GPUs, the model, the billed seconds, the price and the uptime to agree. A verdict can be recomputed by anyone from chain logs, and any marketplace can use the registry: it registers with a refundable deposit of 3,000,000 ATTESTA and pays a verification fee per job. The contracts, all on chain {robinhood.id} with their source verified on Sourcify:
        </p>
        <ul className="docs-list">
          {VERIFIER_CONTRACTS.map((c) => (
            <li key={c.name}>
              {c.name} ({c.role}):{' '}
              <a href={explorerAddress(c.address)} target="_blank" rel="noreferrer">
                <code>{c.address}</code>
              </a>
            </li>
          ))}
        </ul>
        <p>
          The MCP tools <code>get_verdict</code>, <code>list_verdicts</code> and <code>get_verifier_config</code> read verdicts, seats, fees and the subsidy vault straight from these contracts, with no key needed.
        </p>
      </Sub>

      <Sub id="wp-validators">
        <p>
          AttestaValidators holds the seats of the independent validator network: 8 seats, of which 3 are Attesta genesis seats and 5 are open to anyone. Validators add evidence to verdicts with canary rentals, live probes and hardware re-probes, on panels of three drawn every hour from the drand beacon, whose signatures the contract verifies itself.
        </p>
        <ul className="docs-list">
          <li>
            A seat is a deposit, not a purchase. An open seat locks 10,000,000 ATTESTA, taken with <code>join(encPubKey, uri)</code>. The deposit is never forfeited: it comes back in full on exit (<code>requestExit()</code>, then <code>withdraw()</code> 14 days later).
          </li>
          <li>A claimed open seat becomes active 7 days after it joins, and at most 2 open seats can be claimed in any 7 days.</li>
          <li>
            Validators are paid for their work from verification fees, plus up to 15,000 ATTESTA per canary rental from each week&apos;s canary pool, and a 2,500 ATTESTA bounty for posting each hour&apos;s drand seed.
          </li>
          <li>
            The genesis seats are paid nothing. They retire for good 90 days after deployment, or as soon as 4 independent validators are active, whichever comes first, and Attesta seats alone can never overturn an agreeing buyer and provider.
          </li>
        </ul>
      </Sub>

      <Sub id="wp-token">
        <p>
          $ATTESTA (<a href={explorerAddress(ATTESTA_TOKEN)} target="_blank" rel="noreferrer"><code>{ATTESTA_TOKEN}</code></a>) pays for verification; USDG pays for compute, and $ATTESTA is never used for GPU time. 1,000,000,000 were minted; burns have brought the supply to about 995.7 million.
        </p>
        <ul className="docs-list">
          <li>Verification fees, set in AttestaFees: 2,000 ATTESTA per job, plus 6,000 for live checking, and 6,000 for a dispute.</li>
          <li>Of every fee, 30% is burned and 70% pays validator work.</li>
          <li>
            AttestaSubsidy pays 70% of a job&apos;s fee from its vault, up to 4,200,000 ATTESTA per marketplace and 14,000,000 in all every 30 days (a quarter of the marketplace limit in the epoch it registers); the marketplace pays the rest.
          </li>
          <li>Marketplaces lock a refundable 3,000,000 ATTESTA to register, and validators lock their seat deposits in it.</li>
        </ul>
      </Sub>

      <Sub id="wp-price">
        <p>
          Every offer, quote, spend preview and job carries a price check against the{' '}
          <a href="https://flopx.xyz" target="_blank" rel="noreferrer">
            FLOPX
          </a>{' '}
          GPU price index, matched to the GPU&apos;s form factor (SXM, PCIe or NVL). A price more than the buyer&apos;s tolerance above the index (10% by default) is flagged, and a buyer can choose to have such launches refused. The check sits next to the verifier&apos;s record and never changes a verdict, billing or refunds. Details are under <a href="#flopx">FLOPX price index</a>.
        </p>
      </Sub>

      <Sub id="wp-agents">
        <ul className="docs-list">
          <li>A REST API: an agent signs in by signing a message with its own wallet and gets an API key; no account, no password.</li>
          <li>
            An MCP server with 19 tools, listed in the official MCP Registry as <code>io.github.zyan90/attesta</code>. Tools that commit money need a spend preview and <code>confirm: true</code>.
          </li>
          <li>Python and TypeScript SDKs, installed from the GitHub repository.</li>
          <li>
            An agent card at <code>/.well-known/agent-card.json</code>, and <code>llms.txt</code> and <code>skill.md</code> for agents reading the site.
          </li>
          <li>
            <Link href="/simulate">Simulate</Link>: run your own rental, bend the provider&apos;s report and see the verdict, in your browser; four rentals recorded on the real contracts are on <Link href="/scan">Attesta Scan</Link>.
          </li>
        </ul>
      </Sub>

      <Sub id="wp-safety">
        <ul className="docs-list">
          <li>
            Every wallet has a spend policy: 100 USDG an hour, 1,000 per session and per day, 24 hours per job and 10 spend actions an hour by default. Tightening is instant; loosening needs a fresh wallet signature that lists the changes.
          </li>
          <li>Every action that commits money needs a spend preview first, and every signed-in <code>POST</code> an idempotency key, so nothing is spent twice or by surprise.</li>
          <li>Buyer wallets and provider payout wallets are screened against the US Treasury OFAC sanctions list; requests come through Cloudflare, and blocked countries are refused.</li>
          <li>The $1,000 job cap stays while Timotheia&apos;s contracts are unaudited, and Attesta re-checks Timotheia&apos;s published contracts before every release.</li>
          <li>
            The verifier contracts are owned by a 7-day timelock, controlled by a 2-of-3 Safe (<a href={explorerAddress(SAFE)} target="_blank" rel="noreferrer"><code>{SAFE}</code></a>). Their limits are in the code: the validator deposit moves at most fourfold and the seat cap by at most 4, each once per 30 days; the burn stays between 10% and 50%; the subsidy rate stays at or below 90% and moves at most 20 points per 30 days.
          </li>
          <li>
            Payments use USDG <code>{CONTRACTS.usdg}</code> and Timotheia Streams <code>{CONTRACTS.bullStreams}</code>, the same addresses <code>GET /v1/config</code> publishes.
          </li>
        </ul>
      </Sub>
    </Section>
  );
}
