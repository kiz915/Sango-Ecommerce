import type { Product } from "./types";

const rupee = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 });
export const money = (n: number) => rupee.format(n);

export const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/** "180cm" -> 180. Null when the size is not a height. */
export function heightOf(p: Pick<Product, "size">): number | null {
  const m = /([\d.]+)\s*(cm|m)\b/i.exec(p.size ?? "");
  if (!m) return null;
  return m[2].toLowerCase() === "m" ? Number(m[1]) * 100 : Number(m[1]);
}

export function sizeLabel(size: string) {
  return size.replace(/(\d)\s*(cm|m)\b/i, "$1 $2");
}

export function titleOf(p: Pick<Product, "name" | "variant">) {
  return p.variant ? `${p.name}, ${p.variant}` : p.name;
}

export const HEIGHT_BANDS = [
  { key: "under-80", label: "Under 80 cm", use: "Desks, shelves and side tables", min: 0, max: 80 },
  { key: "80-150", label: "80 to 150 cm", use: "Beside a sofa or a bed", min: 80, max: 150 },
  { key: "over-150", label: "Over 150 cm", use: "Empty corners and entrances", min: 150, max: Infinity },
] as const;

export function inBand(p: Product, key: string) {
  const band = HEIGHT_BANDS.find((b) => b.key === key);
  const h = heightOf(p);
  return !band || (h !== null && h >= band.min && h < band.max);
}

export const SORTS = {
  "": { label: "Featured", by: () => 0 },
  "price-low": { label: "Price: low to high", by: (a: Product, b: Product) => a.price - b.price },
  "price-high": { label: "Price: high to low", by: (a: Product, b: Product) => b.price - a.price },
  shortest: { label: "Shortest first", by: (a: Product, b: Product) => (heightOf(a) ?? 0) - (heightOf(b) ?? 0) },
  tallest: { label: "Tallest first", by: (a: Product, b: Product) => (heightOf(b) ?? 0) - (heightOf(a) ?? 0) },
} as const;

export type Filters = { category?: string; height?: string; max?: string; q?: string; sort?: string };

export function filterProducts(all: Product[], f: Filters) {
  const words = (f.q ?? "").toLowerCase().split(/\s+/).filter(Boolean);
  const found = all.filter(
    (p) =>
      (!f.category || p.category.toLowerCase() === f.category.toLowerCase()) &&
      (!f.height || inBand(p, f.height)) &&
      (!Number(f.max) || (heightOf(p) ?? Infinity) <= Number(f.max)) &&
      words.every((w) => `${p.name} ${p.variant ?? ""} ${p.category} ${p.size}`.toLowerCase().includes(w)),
  );
  const sort = SORTS[(f.sort ?? "") as keyof typeof SORTS] ?? SORTS[""];
  // Sold-out plants always go last
  return found.sort((a, b) => Number(a.stock === 0) - Number(b.stock === 0) || sort.by(a, b));
}

export function shopUrl(f: Filters) {
  const q = new URLSearchParams(Object.entries(f).filter((e): e is [string, string] => Boolean(e[1])));
  return q.size ? `/shop?${q}` : "/shop";
}

/** Different plants spread evenly from the shortest to the tallest, for the height line-up. */
export function lineUp(all: Product[], count: number) {
  const names = new Set<string>();
  const pool = all
    .filter((p) => p.stock > 0 && p.images[0]?.cutout && heightOf(p))
    .sort((a, b) => heightOf(b)! - heightOf(a)!)
    .filter((p) => !names.has(p.name) && names.add(p.name))
    .reverse();
  if (pool.length <= count) return pool;
  const low = heightOf(pool[0])!;
  const step = (heightOf(pool[pool.length - 1])! - low) / (count - 1);
  const chosen = new Set<Product>();
  for (let i = 0; i < count; i++) {
    const target = low + step * i;
    const left = pool.filter((p) => !chosen.has(p));
    chosen.add(left.reduce((a, b) => (Math.abs(heightOf(b)! - target) < Math.abs(heightOf(a)! - target) ? b : a)));
  }
  return pool.filter((p) => chosen.has(p));
}

/** The plant that opens the home page: the most expensive one that is tall but still fits any room. */
export function showpiece(all: Product[]): Product | undefined {
  const tall = all.filter((p) => p.stock > 0 && p.images[0]?.cutout && heightOf(p));
  const fits = tall.filter((p) => heightOf(p)! >= 150 && heightOf(p)! <= 200);
  return (fits.length > 0 ? fits : tall).sort((a, b) => b.price - a.price)[0];
}

export function related(all: Product[], p: Product, count: number) {
  const h = heightOf(p) ?? 0;
  return all
    .filter((x) => x.category === p.category && x.name !== p.name && x.stock > 0)
    .sort((a, b) => Math.abs((heightOf(a) ?? 0) - h) - Math.abs((heightOf(b) ?? 0) - h))
    .slice(0, count);
}
