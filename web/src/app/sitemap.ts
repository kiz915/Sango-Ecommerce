import type { MetadataRoute } from "next";
import { getPages, getProducts } from "@/lib/api";
import { shopUrl } from "@/lib/plants";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [products, pages] = await Promise.all([getProducts(), getPages()]);
  const site = process.env.SITE_URL;
  const escape = (url: string) => url.replace(/&/g, "&amp;");
  return [
    { url: `${site}/` },
    { url: `${site}/shop` },
    ...[...new Set(products.map((p) => p.category))].map((category) => ({ url: escape(site + shopUrl({ category })) })),
    ...products.map((p) => ({
      url: `${site}/products/${p.slug}`,
      lastModified: p.updatedAt ?? undefined,
      images: p.images.filter((i) => i.kind === "IMAGE").map((i) => escape(i.url)),
    })),
    { url: `${site}/contact` },
    ...pages.map((p) => ({ url: `${site}/${p.slug}` })),
  ];
}
