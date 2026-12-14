import type { Metadata, Viewport } from 'next';
import { IBM_Plex_Mono, Instrument_Sans, Instrument_Serif } from 'next/font/google';
import './base.css';
import './pages.css';
import './site.css';
import { Header } from '@/components/Header';
import { Footer } from '@/components/Chrome';
import { Providers } from '@/lib/session';
import { THEME_SCRIPT } from '@/lib/themeScript';
import { SubpageBand } from '@/components/SubpageBand';

// Self-hosted by next/font (no request to Google at runtime). Instrument Serif for headlines, Instrument Sans
// for UI text, IBM Plex Mono for prices, specs, addresses, hashes and status labels. Plex Mono is not preloaded.
const display = Instrument_Serif({ subsets: ['latin'], weight: '400', style: ['normal', 'italic'], variable: '--font-display', display: 'swap' });
const body = Instrument_Sans({ subsets: ['latin'], weight: ['400', '500', '600', '700'], variable: '--font-body', display: 'swap' });
const mono = IBM_Plex_Mono({ subsets: ['latin'], weight: ['400', '500', '600'], variable: '--font-mono', display: 'swap', preload: false });

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? 'https://www.attestagpu.xyz';
const DESCRIPTION = 'Hardware attestation, independent verifier seats and signed verdicts for GPUs and compute on Robinhood Chain.';

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: 'Attesta: GPU verification onchain',
  description: DESCRIPTION,
  icons: { icon: '/mark.svg' },
  openGraph: { type: 'website', siteName: 'Attesta', url: '/', title: 'Attesta: GPU verification onchain', description: DESCRIPTION },
  twitter: { card: 'summary_large_image', title: 'Attesta: GPU verification onchain', description: DESCRIPTION },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#F4EEE3' },
    { media: '(prefers-color-scheme: dark)', color: '#0C0909' },
  ],
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    // data-theme is set by THEME_SCRIPT before paint, so the server markup cannot know it
    <html lang="en" className={`${display.variable} ${body.variable} ${mono.variable}`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      <body>
        <Providers>
          <SubpageBand />
          <Header />
          <div className="page">{children}</div>
          <Footer />
        </Providers>
      </body>
    </html>
  );
}
