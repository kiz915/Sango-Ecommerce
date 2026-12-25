"use client";

import { useEffect, useState } from "react";

/** Keeps the price and Buy now in view once the buy box has been scrolled past. It presses the same button, so the chosen quantity counts. */
export function BuyBar({ name, price }: { name: string; price: string }) {
  const [past, setPast] = useState(false);
  useEffect(() => {
    const buy = document.getElementById("buy");
    if (!buy) return;
    // Everything below the screen counts as in view, so a fast flick past the buy box is noticed too
    const watch = new IntersectionObserver(([e]) => setPast(!e.isIntersecting), { rootMargin: "0px 0px 99999px" });
    watch.observe(buy);
    return () => watch.disconnect();
  }, []);
  return (
    <div
      inert={!past}
      className={`buy-bar fixed inset-x-0 bottom-0 z-20 border-t border-line bg-paper transition-[translate,visibility] duration-300 ${past ? "" : "invisible translate-y-full"}`}
    >
      <div className="page flex items-center justify-between gap-4 py-2.5">
        <p className="min-w-0 leading-snug">
          <span className="line-clamp-1 font-semibold">{name}</span>
          <span className="tabular-nums">{price}</span>
        </p>
        <button className="btn shrink-0" onClick={() => document.querySelector<HTMLButtonElement>("#buy button.btn")?.click()}>
          Buy now
        </button>
      </div>
    </div>
  );
}
