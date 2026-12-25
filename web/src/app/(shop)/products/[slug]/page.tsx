import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { BuyBar } from "@/components/buy-bar";
import { BuyBox } from "@/components/buy-box";
import { Gallery } from "@/components/gallery";
import { ProductGrid } from "@/components/product-card";
import { Reviews } from "@/components/reviews";
import { ScaleFigure } from "@/components/scale-figure";
import { Stars } from "@/components/stars";
import { getProduct, getProducts, getReviews, getShop } from "@/lib/api";
import { heightOf, money, plural, related, shopUrl, sizeLabel, titleOf } from "@/lib/plants";
import type { Product, Review } from "@/lib/types";

// Pages are finished before they are sent, so a missing product is a real 404
export const ensureStatic = "navigation";

export async function generateStaticParams() {
  return (await getProducts()).map(({ slug }) => ({ slug }));
}

export async function generateMetadata({ params }: PageProps<"/products/[slug]">): Promise<Metadata> {
  const p = await getProduct((await params).slug);
  if (!p) return {};
  return {
    title: `${titleOf(p)}, ${sizeLabel(p.size)}, artificial`,
    description: p.description || `Artificial ${titleOf(p)}, ${sizeLabel(p.size)} tall. ${money(p.price)}.`,
    alternates: { canonical: `/products/${p.slug}` },
    openGraph: { images: photosOf(p) },
  };
}

export default async function ProductPage({ params }: PageProps<"/products/[slug]">) {
  const { slug } = await params;
  const [products, shop] = await Promise.all([getProducts(), getShop()]);
  const p = products.find((x) => x.slug === slug);
  if (!p) notFound();

  const sizes = products.filter((x) => x.name === p.name).sort((a, b) => (heightOf(a) ?? 0) - (heightOf(b) ?? 0));
  const reviews = p.reviewCount > 0 ? await getReviews(slug) : [];
  const more = related(products, p, 4);
  const height = heightOf(p);
  const cutout = p.images.find((i) => i.cutout);
  const facts = [
    ["Height", sizeLabel(p.size)],
    ["Type", p.category],
    ["Material", "Artificial. No water or sunlight needed"],
    ["Pot", p.potIncluded ? "Included" : "Not included"],
  ];

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(p, reviews) }} />
      <div className="page pt-4">
        <nav aria-label="Breadcrumb" className="mb-4 text-muted">
          <Link href="/shop" className="inline-block py-2 hover:text-oxide">
            All plants
          </Link>
          <span aria-hidden> / </span>
          <Link href={shopUrl({ category: p.category })} className="inline-block py-2 hover:text-oxide">
            {p.category}
          </Link>
        </nav>

        <div className="grid gap-x-16 gap-y-8 lg:grid-cols-[1.25fr_1fr]">
          <Gallery photos={p.images} name={titleOf(p)} slug={p.slug} />
          <div className="lg:pt-6">
            <h1 className="text-[clamp(2.75rem,5vw,4.75rem)]">{titleOf(p)}</h1>
            {p.rating !== null && (
              <a href="#reviews" className="mt-3 inline-block hover:text-oxide">
                <Stars rating={p.rating} /> {p.rating.toFixed(1)} from {plural(p.reviewCount, "review")}
              </a>
            )}
            <p className="mt-5 text-3xl tabular-nums">
              <span className="font-semibold">{money(p.price)}</span>
              {p.comparePrice && <s className="ml-3 text-xl text-muted">{money(p.comparePrice)}</s>}
            </p>
            {shop.gstPercent > 0 && <p className="text-muted">Including GST</p>}

            {sizes.length > 1 && (
              <div className="mt-7">
                <h2 className="plain text-base">Choose a size</h2>
                <ul className="mt-3 flex flex-wrap gap-2">
                  {sizes.map((s) => (
                    <li key={s.slug}>
                      <Link
                        href={`/products/${s.slug}`}
                        aria-current={s.slug === p.slug ? "page" : undefined}
                        className="block rounded-[3px] border border-line px-4 py-2 leading-snug hover:border-oxide aria-[current=page]:border-oxide aria-[current=page]:bg-wall"
                      >
                        <span className="block font-semibold">
                          {sizeLabel(s.size)}
                          {s.variant ? `, ${s.variant}` : ""}
                        </span>
                        <span className="text-muted">{s.stock > 0 ? money(s.price) : "Sold out"}</span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <BuyBox slug={p.slug} name={titleOf(p)} stock={p.stock} />

            <p className="mt-5 text-muted">
              {p.price >= shop.freeDeliveryAbove
                ? "Free delivery"
                : `Delivery ${money(shop.deliveryFee)}, free from ${money(shop.freeDeliveryAbove)}`}
              . Arrives about {plural(shop.deliveryDays, "day")} after payment.{" "}
              <Link href="/returns" className="link">
                Returns
              </Link>
            </p>

            {p.description && <p className="mt-7 max-w-[60ch]">{p.description}</p>}

            <dl className="mt-7 border-t border-line">
              {facts.map(([term, value]) => (
                <div key={term} className="flex gap-6 border-b border-line py-3">
                  <dt className="w-24 shrink-0 text-muted">{term}</dt>
                  <dd>{value}</dd>
                </div>
              ))}
            </dl>
          </div>
        </div>
      </div>

      {cutout && height && <ScaleFigure photo={cutout.url} name={titleOf(p)} height={height} />}

      <Reviews reviews={reviews} />

      {more.length > 0 && (
        <section className="page pt-20">
          <h2 className="mb-8 text-5xl">Close to this height</h2>
          <ProductGrid products={more} morph={false} />
        </section>
      )}

      {p.stock > 0 && <BuyBar name={titleOf(p)} price={money(p.price)} />}
    </>
  );
}

const photosOf = (p: Product) => p.images.filter((i) => i.kind === "IMAGE").map((i) => i.url);

/** Tells search engines the price, stock, rating and place in the shop. Ratings appear only when real buyers left them. */
function jsonLd(p: Product, reviews: Review[]) {
  const site = process.env.SITE_URL;
  const crumbs = [
    ["All plants", "/shop"],
    [p.category, shopUrl({ category: p.category })],
    [titleOf(p), `/products/${p.slug}`],
  ];
  return JSON.stringify([
    {
      "@context": "https://schema.org",
      "@type": "Product",
      name: `Artificial ${titleOf(p)}, ${sizeLabel(p.size)}`,
      sku: p.slug,
      description: p.description || undefined,
      image: photosOf(p).map((url) => new URL(url, site).href),
      category: p.category,
      offers: {
        "@type": "Offer",
        price: p.price,
        priceCurrency: "INR",
        availability: `https://schema.org/${p.stock > 0 ? "InStock" : "OutOfStock"}`,
        url: `${site}/products/${p.slug}`,
      },
      ...(p.rating !== null && {
        aggregateRating: {
          "@type": "AggregateRating",
          ratingValue: p.rating,
          reviewCount: p.reviewCount,
        },
        review: reviews.slice(0, 10).map((r) => ({
          "@type": "Review",
          author: { "@type": "Person", name: r.name },
          reviewRating: { "@type": "Rating", ratingValue: r.rating },
          reviewBody: r.body || undefined,
          datePublished: r.createdAt.slice(0, 10),
        })),
      }),
    },
    {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: crumbs.map(([name, path], i) => ({
        "@type": "ListItem",
        position: i + 1,
        name,
        item: site + path,
      })),
    },
  ]).replace(/</g, "\\u003c");
}
