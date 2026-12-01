import type { Metadata, Viewport } from 'next';
import './base.css';
import './pages.css';
import './site.css';
import { Header } from '@/components/Header';
import { Footer } from '@/components/Chrome';
import { Providers } from '@/lib/session';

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
    <html lang="en">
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
