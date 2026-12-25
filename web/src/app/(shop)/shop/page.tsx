import type { Metadata } from "next";
import { X } from "lucide-react";
import Link from "next/link";
import { Suspense } from "react";
import { ProductGrid } from "@/components/product-card";
import { PageHead } from "@/components/room";
import { SortSelect } from "@/components/sort-select";
import { getProducts } from "@/lib/api";
import { type Filters, filterProducts, HEIGHT_BANDS, inBand, money, plural, shopUrl, showpiece } from "@/lib/plants";

/** Google keeps one page per plant type. Searches and other filter mixes point back to it. */
export async function generateMetadata({ searchParams }: PageProps<"/shop">): Promise<Metadata> {
  const [params, products] = await Promise.all([searchParams, getProducts()]);
  const category = products.find((p) => p.category.toLowerCase() === String(params.category).toLowerCase())?.category;
  const found = category ? products.filter((p) => p.category === category) : products;
  const what = category ? `artificial ${category.toLowerCase()}${category === "Flowering" ? " plants" : ""}` : "artificial plants";
  return {
    title: category ? `A${what.slice(1)}` : "All artificial plants",
    description: `${plural(found.length, "plant")} from ${money(Math.min(...found.map((p) => p.price)))}. Compare ${what} by height and price.`,
    alternates: { canonical: shopUrl({ category }) },
    robots: { index: !params.q, follow: true },
  };
}

export default function ShopPage({ searchParams }: PageProps<"/shop">) {
  return (
    <Suspense
      fallback={
        <div className="min-h-dvh">
          <PageHead title="Plants" />
        </div>
      }
    >
      <Results searchParams={searchParams} />
    </Suspense>
  );
}

async function Results({ searchParams }: Pick<PageProps<"/shop">, "searchParams">) {
  const [params, products] = await Promise.all([searchParams, getProducts()]);
  const one = (key: string) => (typeof params[key] === "string" ? params[key] : undefined);
  const filters: Filters = {
    category: one("category"),
    height: one("height"),
    max: one("max"),
    q: one("q"),
    sort: one("sort"),
  };
  const found = filterProducts(products, filters);
  const categories = [...new Set(products.map((p) => p.category))].sort();
  const category = categories.find((c) => c.toLowerCase() === filters.category?.toLowerCase());

  const ofType = category ? products.filter((p) => p.category === category) : products;

  return (
    <>
      <PageHead title={filters.q ? `Results for “${filters.q}”` : (category ?? "All plants")} plant={filters.q ? undefined : showpiece(ofType)}>
        {filters.q ? undefined : `From ${money(Math.min(...ofType.map((p) => p.price)))}. Compare by height and price.`}
      </PageHead>
      <div className="page mt-8 grid gap-x-12 gap-y-6 lg:grid-cols-[13rem_1fr]">
        <aside aria-label="Filters" className="flex min-w-0 flex-col gap-6">
          <FilterGroup
            title="Type"
            current={category}
            options={categories.map((c) => ({
              key: c,
              label: c,
              count: products.filter((p) => p.category === c).length,
            }))}
            href={(key) => shopUrl({ ...filters, category: key })}
          />
          <FilterGroup
            title="Height"
            current={filters.height}
            options={HEIGHT_BANDS.map((b) => ({
              ...b,
              count: products.filter((p) => inBand(p, b.key)).length,
            }))}
            href={(key) => shopUrl({ ...filters, height: key })}
          />
        </aside>
        <div className="min-w-0">
          <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
            <p role="status" className="text-muted">
              {plural(found.length, "plant")}
            </p>
            <SortSelect filters={filters} />
          </div>
          {Number(filters.max) > 0 && (
            <Link
              href={shopUrl({ ...filters, max: undefined })}
              className="mb-6 inline-flex min-h-11 items-center gap-2 rounded-[3px] bg-wall px-4 font-medium hover:text-oxide"
            >
              Up to {Number(filters.max)} cm
              <X size={16} aria-label="Remove this limit" />
            </Link>
          )}
          {found.length > 0 ? (
            <ProductGrid products={found} onTop />
          ) : (
            <div className="flex flex-col items-start gap-5 bg-wall p-8">
              <p>No plants match. Try a shorter word or remove a filter.</p>
              <Link href="/shop" className="btn">
                Show all plants
              </Link>
            </div>
          )}
        </div>
      </div>
    </>
  );
}

function FilterGroup({
  title,
  options,
  current,
  href,
}: {
  title: string;
  options: { key: string; label: string; count: number }[];
  current?: string;
  href: (key?: string) => string;
}) {
  return (
    <div>
      <h2 className="plain text-lg">{title}</h2>
      <ul className="scroll-x -mx-4 mt-2 flex gap-2 px-4 lg:mx-0 lg:flex-col lg:gap-0 lg:px-0">
        {[{ key: undefined, label: "Any", count: null }, ...options].map((o) => {
          const active = current === o.key;
          return (
            <li key={o.label}>
              <Link
                href={href(o.key)}
                scroll={false}
                aria-current={active || undefined}
                className="flex justify-between gap-3 whitespace-nowrap rounded-[3px] border border-line px-3 py-2 hover:text-oxide aria-[current=true]:border-oxide aria-[current=true]:font-semibold aria-[current=true]:text-oxide lg:border-0 lg:px-0"
              >
                {o.label}
                {o.count !== null && <span className="font-normal tabular-nums text-muted">{o.count}</span>}
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
