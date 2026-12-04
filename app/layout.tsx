import type { Metadata, Viewport } from 'next';
import { IBM_Plex_Mono, Inter, Inter_Tight } from 'next/font/google';
import './base.css';
import './pages.css';
import './site.css';
import { Header } from '@/components/Header';
import { Footer } from '@/components/Chrome';
import { Providers } from '@/lib/session';

// Self-hosted by next/font (no request to Google at runtime). Inter Tight for display (600 headlines,
// 500 buttons and nav), Inter for body text, IBM Plex Mono for numbers, prices, addresses, hashes and code.
// Inter and Inter Tight are variable fonts: one file each covers every weight. Plex Mono is not preloaded:
// it is mostly below the fold, so it does not compete with the text fonts on the first paint.
const display = Inter_Tight({ subsets: ['latin'], variable: '--font-display', display: 'swap' });
const body = Inter({ subsets: ['latin'], variable: '--font-body', display: 'swap' });
const mono = IBM_Plex_Mono({ subsets: ['latin'], weight: ['400', '500', '600'], variable: '--font-mono', display: 'swap', preload: false });

export const metadata: Metadata = {
  title: 'Attesta: verified GPU compute for agents',
  description: 'Rent H100 and H200 GPUs by the 15-minute interval and pay in USDG through Bull streams on Robinhood Chain.',
  icons: { icon: '/mark.svg' },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: '#0C0909',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${display.variable} ${body.variable} ${mono.variable}`}>
      <body>
        <Providers>
          <Header />
          {children}
          <Footer />
        </Providers>
      </body>
    </html>
  );
}
