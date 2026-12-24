"use client";

import { X } from "lucide-react";
import Link from "next/link";
import { setQty, useCart, useQuote } from "@/lib/cart";
import { money, sizeLabel } from "@/lib/plants";
import { Qty } from "./qty";

const ID = "cart";
const drawer = () => document.getElementById(ID) as HTMLDialogElement;
export const openCart = () => drawer().showModal();
const closeCart = () => drawer().close();

export function CartDrawer() {
  const items = useCart();
  const { quote, failed } = useQuote(items);
  const blocked = quote?.lines.some((l) => l.qty > l.available) || (quote && quote.lines.length < items.length);

  return (
    <dialog
      id={ID}
      aria-labelledby="cart-title"
      onClick={(e) => e.target === e.currentTarget && closeCart()}
      className="drawer m-0 ml-auto h-dvh max-h-none w-full max-w-md bg-paper text-ink"
    >
      <div className="flex h-full flex-col">
        <div className="flex items-center justify-between border-b border-line py-3 pl-5 pr-3">
          <h2 id="cart-title" className="text-xl">
            Your cart
          </h2>
          <button onClick={closeCart} aria-label="Close cart" className="grid size-11 place-items-center">
            <X size={20} aria-hidden />
          </button>
        </div>

        {items.length === 0 ? (
          <div className="flex flex-1 flex-col items-start gap-5 p-5">
            <p>Your cart is empty.</p>
            <Link href="/shop" onClick={closeCart} className="btn">
              Browse plants
            </Link>
          </div>
        ) : failed ? (
          <p role="alert" className="p-5">
            We could not load prices just now. Close the cart and open it again in a minute.
          </p>
        ) : !quote ? (
          <p className="p-5 text-muted">Loading your cart</p>
        ) : (
          <>
            <ul className="flex-1 divide-y divide-line overflow-y-auto px-5">
              {items.map((item) => {
                const line = quote.lines.find((l) => l.slug === item.slug);
                if (!line) {
                  return (
                    <li key={item.slug} className="flex items-center justify-between gap-4 py-5">
                      <p>This plant is no longer sold.</p>
                      <button onClick={() => setQty(item.slug, 0)} className="link">
                        Remove
                      </button>
                    </li>
                  );
                }
                return (
                  <li key={item.slug} className="flex flex-col gap-3 py-5">
                    <div className="flex justify-between gap-4">
                      <div>
                        <Link href={`/products/${line.slug}`} onClick={closeCart} className="font-semibold hover:text-oxide">
                          {line.name}
                        </Link>
                        <p className="text-muted">{sizeLabel(line.size)}</p>
                      </div>
                      <p className="font-semibold tabular-nums">{money(line.price * item.qty)}</p>
                    </div>
                    <div className="flex items-center justify-between">
                      <Qty name={line.name} value={item.qty} max={line.available} onChange={(n) => setQty(item.slug, n)} />
                      <button onClick={() => setQty(item.slug, 0)} className="link" aria-label={`Remove ${line.name}`}>
                        Remove
                      </button>
                    </div>
                    {line.available < item.qty && (
                      <p className="text-oxide">{line.available === 0 ? "Sold out. Remove it to continue." : `Only ${line.available} left.`}</p>
                    )}
                  </li>
                );
              })}
            </ul>
            <div className="flex flex-col gap-4 border-t border-line p-5">
              {quote.deliveryFee > 0 && (
                <p className="text-muted">Add {money(quote.freeDeliveryAbove - quote.subtotal)} more for free delivery.</p>
              )}
              <p className="flex justify-between text-lg font-semibold">
                <span>Subtotal</span>
                <span className="tabular-nums">{money(quote.subtotal)}</span>
              </p>
              {blocked ? (
                <button className="btn" disabled>
                  Fix the items above to continue
                </button>
              ) : (
                <Link href="/checkout" onClick={closeCart} className="btn">
                  Checkout
                </Link>
              )}
            </div>
          </>
        )}
      </div>
    </dialog>
  );
}
