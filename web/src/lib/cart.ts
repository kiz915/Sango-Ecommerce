"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import type { CartItem, Quote } from "./types";

// Only the plant and quantity are kept here. Names, prices and stock always come from the server.
const KEY = "sf-cart";
const EMPTY: CartItem[] = [];
const listeners = new Set<() => void>();
let raw: string | null = null;
let items = EMPTY;

function read(): CartItem[] {
  const now = localStorage.getItem(KEY);
  if (now !== raw) {
    raw = now;
    try {
      const saved: unknown = JSON.parse(now ?? "[]");
      items = Array.isArray(saved)
        ? saved.filter((i): i is CartItem => typeof i?.slug === "string" && Number.isInteger(i?.qty) && i.qty > 0)
        : EMPTY;
    } catch {
      items = EMPTY;
    }
  }
  return items;
}

function subscribe(fn: () => void) {
  listeners.add(fn);
  window.addEventListener("storage", fn);
  return () => {
    listeners.delete(fn);
    window.removeEventListener("storage", fn);
  };
}

export function setQty(slug: string, qty: number) {
  const now = read();
  const next = now.some((i) => i.slug === slug)
    ? now.map((i) => (i.slug === slug ? { slug, qty } : i))
    : [...now, { slug, qty }];
  localStorage.setItem(KEY, JSON.stringify(next.filter((i) => i.qty > 0)));
  listeners.forEach((fn) => fn());
}

export function addToCart(slug: string, qty: number, max: number) {
  const had = read().find((i) => i.slug === slug)?.qty ?? 0;
  setQty(slug, Math.min(had + qty, max));
}

export function clearCart() {
  localStorage.removeItem(KEY);
  listeners.forEach((fn) => fn());
}

export const useCart = () => useSyncExternalStore(subscribe, read, () => EMPTY);

/** Live prices from the server for these items. */
export function useQuote(items: CartItem[], couponCode = "", email = "") {
  const [quote, setQuote] = useState<Quote | null>(null);
  const [failed, setFailed] = useState(false);
  const body = JSON.stringify({ items, couponCode, email });
  const empty = items.length === 0;

  useEffect(() => {
    if (empty) return;
    const stop = new AbortController();
    fetch("/api/checkout/quote", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body,
      signal: stop.signal,
    })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((q: Quote) => {
        setQuote(q);
        setFailed(false);
      })
      .catch(() => {
        if (!stop.signal.aborted) setFailed(true);
      });
    return () => stop.abort();
  }, [body, empty]);

  return { quote: empty ? null : quote, failed };
}
