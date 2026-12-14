// The 1200x630 share card (Open Graph and Twitter): the v4 micro-block backdrop in Dark, the Soft A mark and
// an Instrument Serif headline. Rendered once at build time; fonts are the OFL files from @fontsource.
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { ImageResponse } from 'next/og';
import { SHARE_IMAGE_ALT } from '@/lib/meta';
import { paintBlocks } from '@/lib/microblock';
import { encodePng } from '@/lib/png';

export const alt = SHARE_IMAGE_ALT;
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

const INK = '#0C0909';
const RED = '#D7372A';
const CREAM = '#F4EEE3';

const font = (pkg: string, file: string) => readFile(join(process.cwd(), 'node_modules', '@fontsource', pkg, 'files', file));

function backdrop(): string {
  const { width: W, height: H } = size;
  const px = new Uint8Array(W * H * 4);
  paintBlocks(px, W, H, 'dark', 'hero', 1.2); // 6px cells at 1200px wide
  return `data:image/png;base64,${encodePng(px, W, H).toString('base64')}`;
}

export default async function Image() {
  const [serif, mono] = await Promise.all([font('instrument-serif', 'instrument-serif-latin-400-normal.woff'), font('ibm-plex-mono', 'ibm-plex-mono-latin-500-normal.woff')]);
  return new ImageResponse(
    (
      <div style={{ width: '100%', height: '100%', display: 'flex', position: 'relative', background: INK, color: CREAM }}>
        <img src={backdrop()} width={size.width} height={size.height} alt="" style={{ position: 'absolute', top: 0, left: 0 }} />
        <div style={{ position: 'absolute', top: 0, left: 0, width: size.width, height: size.height, display: 'flex', flexDirection: 'column', padding: '64px 72px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 18 }}>
            <svg width="46" height="53" viewBox="0 0 26 30">
              <path d="M13 1.5c.9 0 1.6.5 2.1 1.3l10.2 22.3c.7 1.6-.4 3.4-2.2 3.4H2.9c-1.8 0-2.9-1.8-2.2-3.4L10.9 2.8c.5-.8 1.2-1.3 2.1-1.3z" fill={CREAM} />
              <circle cx="13" cy="17.2" r="3.4" fill={INK} />
            </svg>
            <div style={{ fontFamily: 'Instrument Serif', fontSize: 48, letterSpacing: '-0.01em' }}>Attesta</div>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', marginTop: 58 }}>
            <div style={{ fontFamily: 'Instrument Serif', fontSize: 128, lineHeight: 0.98, letterSpacing: '-0.02em', display: 'flex', flexDirection: 'column' }}>
              <span>GPUs, verified</span>
              <span>onchain.</span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 16, marginTop: 30, fontFamily: 'IBM Plex Mono', fontSize: 24, letterSpacing: '0.04em', textTransform: 'uppercase' }}>
              <div style={{ width: 12, height: 12, background: RED }} />
              <span>Signed verdicts · 2 of 3 verifier panel</span>
            </div>
          </div>
        </div>
      </div>
    ),
    {
      ...size,
      fonts: [
        { name: 'Instrument Serif', data: serif, weight: 400, style: 'normal' },
        { name: 'IBM Plex Mono', data: mono, weight: 500, style: 'normal' },
      ],
    },
  );
}
