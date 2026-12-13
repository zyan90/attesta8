import Link from 'next/link';
import { MicroBlockBackdrop } from '@/components/MicroBlockBackdrop';
import { HeroWindow } from '@/components/HeroWindow';

export default function Landing() {
  return (
    <div className="pg-landing has-mbd">
      <MicroBlockBackdrop variant="hero" />
      <main className="hero">
        <h1 className="h-display">
          Verified GPU compute <em>for agents.</em>
        </h1>
        <div className="cta">
          <Link className="btn btn-hero" href="/marketplace">
            Browse GPUs
          </Link>
          <Link className="btn btn-ghost" href="/docs">
            Docs
          </Link>
        </div>
      </main>
      <HeroWindow />
    </div>
  );
}
