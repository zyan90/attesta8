import Link from 'next/link';
import { MicroBlockBackdrop } from '@/components/MicroBlockBackdrop';
import { HeroWindow } from '@/components/HeroWindow';
import { robinhood } from '@/lib/chain';

export default function Landing() {
  return (
    <div className="pg-landing has-mbd">
      <MicroBlockBackdrop variant="hero" />
      <main className="hero">
        <h1 className="h-display">
          GPUs, verified
          <br />
          onchain.
        </h1>
        <Link className="rent" href="/verify">
          Verify compute
          <span className="rent-arrow" aria-hidden="true">
            <svg viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
              <path d="M3 9h12M10 4l5 5-5 5" />
            </svg>
          </span>
        </Link>
        <Link className="hero-alt" href="/marketplace">
          Rent a GPU
        </Link>
      </main>

      <figure className="panel-card" aria-label="2-of-3 verifier panel">
        <div className="pc-frame">
          <i className="pc-notch"></i>
          <svg viewBox="0 0 160 200" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
            <path d="M80 30L104 88H56z" strokeLinejoin="round" />
            <circle cx="80" cy="66" r="8" />
            <path d="M80 98v14" strokeDasharray="3 3" />
            <path d="M80 124L38 154h84z" strokeWidth="1.6" />
            <circle cx="80" cy="124" r="7" fill="currentColor" />
            <circle cx="38" cy="154" r="7" fill="currentColor" />
            <circle cx="122" cy="154" r="7" />
          </svg>
          <span className="pc-count mono">2 OF 3</span>
        </div>
        <figcaption>
          Live on
          <br />
          {robinhood.name}
        </figcaption>
      </figure>

      <HeroWindow />

      <div className="hero-foot">
        <p className="tagline">Signed verdicts for agents and compute networks</p>
        <div className="chain">
          <svg className="chain-globe" viewBox="0 0 48 48" aria-hidden="true">
            <defs>
              <clipPath id="globe-clip">
                <circle cx="24" cy="24" r="22" />
              </clipPath>
            </defs>
            <g clipPath="url(#globe-clip)">
              <rect width="48" height="48" fill="var(--wrow)" />
              {[4, 10, 16, 22, 28, 34, 40].map((y) => (
                <rect key={y} y={y} width="48" height="3.4" fill="var(--brand-red)" />
              ))}
            </g>
            <ellipse cx="24" cy="24" rx="9" ry="22" fill="none" stroke="var(--ink)" strokeWidth="1.6" />
            <circle cx="24" cy="24" r="22" fill="none" stroke="var(--ink)" strokeWidth="1.8" />
          </svg>
          <b className="chain-id">{robinhood.id}</b>
          <span>{robinhood.name}</span>
        </div>
      </div>
    </div>
  );
}
