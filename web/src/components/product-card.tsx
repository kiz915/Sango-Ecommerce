import Image from "next/image";
import Link from "next/link";
import { ViewTransition } from "react";
import { Stars } from "./stars";
import { money, sizeLabel, titleOf } from "@/lib/plants";
import type { Product } from "@/lib/types";

/**
 * morph: the clicked photo grows into the product page. Off where the grid sits below another product.
 * onTop: the grid is the first thing on the page, so its first row loads at once.
 */
export function ProductGrid({ products, morph = true, onTop = false }: { products: Product[]; morph?: boolean; onTop?: boolean }) {
  return (
    <ul className="grid grid-cols-2 gap-x-4 gap-y-10 md:grid-cols-3 lg:grid-cols-4 lg:gap-x-6">
      {products.map((p, i) => (
        <li key={p.slug} className="rise-in">
          <ProductCard product={p} morph={morph} now={onTop && i < 4} />
        </li>
      ))}
    </ul>
  );
}

function ProductCard({ product: p, morph, now }: { product: Product; morph: boolean; now: boolean }) {
  const photo = p.images.find((i) => i.kind === "IMAGE");
  return (
    <Link href={`/products/${p.slug}`} className="group block">
      <div className="glint relative aspect-4/5 overflow-hidden rounded-[3px] bg-wall">
        {photo?.cutout && <div className="absolute inset-x-0 bottom-0 h-[14%] bg-wood/35" />}
        {photo && (
          <ViewTransition name={morph ? `plant-${p.slug}` : undefined} share="morph" default="none">
            <Image
              src={photo.url}
              alt={photo.alt ?? titleOf(p)}
              fill
              loading={now ? "eager" : "lazy"}
              fetchPriority={now ? "high" : "auto"}
              sizes="(min-width: 1024px) 20rem, (min-width: 768px) 33vw, 50vw"
              className={
                photo.cutout
                  ? "origin-bottom object-contain object-bottom px-[8%] pb-[7%] pt-[8%] transition-transform duration-300 group-hover:scale-[1.04]"
                  : "object-cover"
              }
            />
          </ViewTransition>
        )}
        {!photo && <span className="absolute inset-0 grid place-items-center text-muted">Photo coming soon</span>}
        {p.stock === 0 && <span className="absolute left-3 top-3 rounded-[3px] bg-ink px-2 py-0.5 text-sm text-white">Sold out</span>}
      </div>
      <h3 className="mt-4 text-lg leading-snug group-hover:text-oxide">{titleOf(p)}</h3>
      <p className="mt-1 flex justify-between gap-3">
        <span className="text-muted">{sizeLabel(p.size)}</span>
        <span className="tabular-nums">
          {p.comparePrice && <s className="mr-2 text-muted">{money(p.comparePrice)}</s>}
          <span className="font-semibold">{money(p.price)}</span>
        </span>
      </p>
      {p.rating !== null && (
        <p className="mt-1 text-sm text-muted">
          <Stars rating={p.rating} /> {p.rating.toFixed(1)} ({p.reviewCount})
        </p>
      )}
    </Link>
  );
}
