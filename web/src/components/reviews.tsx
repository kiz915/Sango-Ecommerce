import type { Review } from "@/lib/types";
import { Stars } from "./stars";

const date = new Intl.DateTimeFormat("en-IN", {
  dateStyle: "medium",
  timeZone: "Asia/Kolkata",
});

export function Reviews({ reviews }: { reviews: Review[] }) {
  if (reviews.length === 0) return null;
  return (
    <section id="reviews" className="page pt-20">
      <h2 className="text-5xl">Reviews</h2>
      <p className="mt-2 text-muted">From customers who bought this plant here.</p>
      <ul className="mt-8 grid gap-x-16 gap-y-10 md:grid-cols-2">
        {reviews.map((r) => (
          <li key={r.createdAt + r.name}>
            <Stars rating={r.rating} />
            {r.body && <p className="mt-2 whitespace-pre-wrap break-words">{r.body}</p>}
            <p className="mt-2 text-muted">
              {r.name}, {date.format(new Date(r.createdAt))}
            </p>
            {r.reply && (
              <p className="mt-3 border-l-2 border-leaf pl-4">
                <span className="font-semibold">Our reply:</span> {r.reply}
              </p>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
