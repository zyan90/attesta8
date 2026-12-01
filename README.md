# Attesta website

The website for Attesta, built with Next.js and deployed on Vercel. The API lives in a separate repo (zyan90/attesta) and runs on Railway.

## Pages

- `/` home
- `/marketplace` GPU offers with filters
- `/book` configure and fund a job
- `/jobs/[id]` a running job
- `/docs` API endpoints
- `/providers`, `/trust` coming soon

## Settings

Copy `.env.example` to `.env.local` and fill in the values. Never commit `.env` files.

- `NEXT_PUBLIC_API_MOCK`: `true` shows sample data, labelled "Sample data"
- `NEXT_PUBLIC_API_BASE`: the Attesta API address on Railway
- `NEXT_PUBLIC_CHAIN`: `robinhood` or `robinhood-testnet`
- `NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID`: from WalletConnect Cloud

## Run it

```
npm install
npm run dev
```

Before committing: `npm run typecheck && npm run build`.

## Design

`design/html` holds the design pages and `base.css`; `design/reference` holds the reference screenshots. `app/base.css` is a copy of `design/html/base.css`, and `app/pages.css` holds each design page's styles scoped under a page class.
