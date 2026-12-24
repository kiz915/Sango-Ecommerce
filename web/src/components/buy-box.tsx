"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { addToCart } from "@/lib/cart";
import { openCart } from "./cart-drawer";
import { Qty } from "./qty";

const LOW_STOCK = 5;

export function BuyBox({ slug, name, stock }: { slug: string; name: string; stock: number }) {
  const [qty, setQty] = useState(1);
  const router = useRouter();

  if (stock === 0) return <p className="mt-7 bg-wall p-4 font-semibold">Sold out for now.</p>;

  return (
    <div className="mt-7 flex flex-col gap-4">
      <div className="flex items-center gap-4">
        <Qty name={name} value={qty} max={stock} onChange={setQty} />
        <p className={stock <= LOW_STOCK ? "font-semibold text-oxide" : "text-leaf"}>
          {stock <= LOW_STOCK ? `Only ${stock} left` : "In stock"}
        </p>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <button className="btn" onClick={() => router.push(`/checkout?${new URLSearchParams({ buy: slug, qty: String(qty) })}`)}>
          Buy now
        </button>
        <button
          className="btn btn-quiet"
          onClick={() => {
            addToCart(slug, qty, stock);
            openCart();
          }}
        >
          Add to cart
        </button>
      </div>
    </div>
  );
}
