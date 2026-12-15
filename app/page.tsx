import Link from 'next/link';
import { MicroBlockBackdrop } from '@/components/MicroBlockBackdrop';
import { HeroWindow } from '@/components/HeroWindow';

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

      <HeroWindow />

      <div className="hero-foot">
        <p className="tagline">Signed verdicts for agents and compute networks</p>
      </div>
    </div>
  );
}
