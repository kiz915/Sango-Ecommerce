"use client";

import { ShoppingBag } from "lucide-react";
import { useCart } from "@/lib/cart";
import { openCart } from "./cart-drawer";

export function CartButton() {
  const count = useCart().reduce((n, i) => n + i.qty, 0);
  return (
    <button onClick={openCart} aria-label={`Open cart, ${count} in it`} className="relative grid size-11 shrink-0 place-items-center">
      <ShoppingBag size={22} aria-hidden />
      {count > 0 && (
        <span key={count} className="pop absolute right-0 top-0 grid h-5 min-w-5 place-items-center rounded-full bg-oxide px-1 text-xs font-semibold text-white">
          {count}
        </span>
      )}
    </button>
  );
}
