import { priceBadge, type ApiPriceCheck } from '@/lib/priceCheck';

/** "Fair price" or "Above index +N%" from the FLOPX price check; nothing when there is no reading. */
export function PricePill({ check }: { check: ApiPriceCheck | null | undefined }) {
  const b = priceBadge(check);
  if (!b) return null;
  return (
    <span className={`pill${b.above ? ' pill-red' : ' pill-dim'}`} title={b.title} style={{ marginLeft: 6 }}>
      {b.label}
    </span>
  );
}
