import "server-only";
import { cacheLife } from "next/cache";
import type { Product, Shop } from "./types";

async function get<T>(path: string): Promise<T> {
  const res = await fetch(`${process.env.API_URL}${path}`, { signal: AbortSignal.timeout(10_000) });
  if (!res.ok) throw new Error(`API ${path} answered ${res.status}`);
  return res.json();
}

/** Admin changes show on the site within about a minute. */
export async function getProducts(): Promise<Product[]> {
  "use cache";
  cacheLife("minutes");
  const products = await get<Product[]>("/api/products");
  return products.map((p) => ({ ...p, images: p.images.map((i) => ({ ...i, url: photoUrl(i.url) })) }));
}

export async function getProduct(slug: string) {
  return (await getProducts()).find((p) => p.slug === slug);
}

export async function getShop(): Promise<Shop> {
  "use cache";
  cacheLife("minutes");
  return get<Shop>("/api/shop");
}

function photoUrl(url: string) {
  return new URL(url, process.env.API_URL).href;
}
