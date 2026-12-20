# Attesta website

The website for Attesta, built with Next.js and deployed on Vercel. The API lives in a separate repo (zyan90/attesta) and runs on Railway.

## Pages

- `/` home
- `/marketplace` GPU offers with filters
- `/book` configure and fund a job
- `/jobs/[id]` a running job
- `/docs` agent guide: sign-in, quotes, funding, MCP, SDKs and the API endpoints
- `/trust` trust classes, the verifier panel, failure handling and public receipts
- `/providers` coming soon

## Settings

Copy `.env.example` to `.env.local` and fill in the values. Never commit `.env` files.

- `NEXT_PUBLIC_API_MOCK`: `true` shows sample data, labelled "Sample data"
- `NEXT_PUBLIC_API_BASE`: the Attesta API address on Railway
- `NEXT_PUBLIC_CHAIN`: `robinhood` or `robinhood-testnet`
- `NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID`: optional; turns on WalletConnect (phone wallets by QR code). Get one free at cloud.reown.com

## Run it

```
npm install
npm run dev
```

Before committing: `npm run typecheck && npm run build`.

## Design

`design/html` holds the design pages and `base.css`; `design/reference` holds the reference screenshots. `app/base.css` is a copy of `design/html/base.css`, and `app/pages.css` holds each design page's styles scoped under a page class.

## Wallets and funding

The site connects browser wallets (MetaMask, Rabby, Coinbase Wallet extension, wallet in-app browsers) and, when a project id is set, WalletConnect, with wagmi and viem. `zod` is pinned to 4.6.7 in `overrides` because WalletConnect's packages pull an older one with a known advisory. Signing in signs Attesta's sign-in text; no transaction. Funding asks the API for Timotheia's unsigned transactions and your wallet sends them: a USDG approval and a Timotheia stream. The site refuses any other transaction, another chain or another sender.

When the API runs Timotheia (formerly Bull) in simulated mode (`/v1/health` says `bullMode: fake`), nothing is sent on chain: the API's simulator stands in, and the site says so. Timotheia is not on Robinhood Chain testnet, so real funding needs `NEXT_PUBLIC_CHAIN=robinhood` and an API with `BULL_MODE=http`.
