import { Star } from "lucide-react";

export function Stars({ rating }: { rating: number }) {
  return (
    <span role="img" aria-label={`${rating} out of 5 stars`} className="inline-flex align-[-0.15em] text-oxide">
      {[1, 2, 3, 4, 5].map((n) => (
        <Star key={n} aria-hidden className={`size-[1.1em] ${n <= Math.round(rating) ? "fill-current" : ""}`} />
      ))}
    </span>
  );
}
