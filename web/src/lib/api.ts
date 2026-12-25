import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import type { PageLink, Product, Review, Shop, TextPage } from "./types";

/** With API_URL on a private network, which is not there yet during the build, BUILD_API_URL is the API's public address. */
const apiUrl = () => (process.env.NEXT_PHASE === "phase-production-build" && process.env.BUILD_API_URL) || process.env.API_URL;

async function get<T>(path: string): Promise<T> {
  const res = await fetch(`${apiUrl()}${path}`, { signal: AbortSignal.timeout(10_000) });
  if (!res.ok) throw new Error(`API ${path} answered ${res.status}`);
  return res.json();
}

/** Saving in the admin clears everything with this tag, so changes show at once. */
export const SHOP_TAG = "shop";

export async function getProducts(): Promise<Product[]> {
  "use cache";
  cacheLife("minutes");
  cacheTag(SHOP_TAG);
  const products = await get<Product[]>("/api/products");
  return products.map((p) => ({ ...p, images: p.images.map((i) => ({ ...i, url: photoUrl(i.url) })) }));
}

export async function getProduct(slug: string) {
  return (await getProducts()).find((p) => p.slug === slug);
}

export async function getShop(): Promise<Shop> {
  "use cache";
  cacheLife("minutes");
  cacheTag(SHOP_TAG);
  return get<Shop>("/api/shop");
}

export async function getReviews(slug: string): Promise<Review[]> {
  "use cache";
  cacheLife("minutes");
  cacheTag(SHOP_TAG);
  return get<Review[]>(`/api/products/${encodeURIComponent(slug)}/reviews`);
}

export async function getPages(): Promise<PageLink[]> {
  "use cache";
  cacheLife("minutes");
  cacheTag(SHOP_TAG);
  return get<PageLink[]>("/api/pages");
}

export async function getPage(slug: string): Promise<TextPage | null> {
  "use cache";
  cacheLife("minutes");
  cacheTag(SHOP_TAG);
  const known = (await getPages()).some((p) => p.slug === slug);
  return known ? get<TextPage>(`/api/pages/${encodeURIComponent(slug)}`) : null;
}

/** The first photos came with the website (public/photos). Photos added in the admin have a full address. */
function photoUrl(url: string) {
  if (url.startsWith("/photos/")) return url;
  return new URL(url, process.env.API_URL).href;
}
