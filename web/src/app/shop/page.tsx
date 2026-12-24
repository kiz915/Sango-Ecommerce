import type { Metadata } from "next";
import { X } from "lucide-react";
import Link from "next/link";
import { Suspense } from "react";
import { ProductGrid } from "@/components/product-card";
import { SortSelect } from "@/components/sort-select";
import { getProducts } from "@/lib/api";
import { type Filters, filterProducts, HEIGHT_BANDS, inBand, plural, shopUrl } from "@/lib/plants";

export const metadata: Metadata = { title: "All artificial plants" };

export default function ShopPage({ searchParams }: PageProps<"/shop">) {
  return (
    <div className="page pt-10">
      <Suspense fallback={<h1 className="min-h-dvh text-5xl">Plants</h1>}>
        <Results searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function Results({ searchParams }: Pick<PageProps<"/shop">, "searchParams">) {
  const [params, products] = await Promise.all([searchParams, getProducts()]);
  const one = (key: string) => (typeof params[key] === "string" ? params[key] : undefined);
  const filters: Filters = { category: one("category"), height: one("height"), max: one("max"), q: one("q"), sort: one("sort") };
  const found = filterProducts(products, filters);
  const categories = [...new Set(products.map((p) => p.category))].sort();
  const category = categories.find((c) => c.toLowerCase() === filters.category?.toLowerCase());

  return (
    <>
      <h1 className="text-5xl">{filters.q ? `Results for “${filters.q}”` : (category ?? "All plants")}</h1>
      <div className="mt-8 grid gap-x-12 gap-y-6 lg:grid-cols-[13rem_1fr]">
        <aside aria-label="Filters" className="flex min-w-0 flex-col gap-6">
          <FilterGroup
            title="Type"
            current={category}
            options={categories.map((c) => ({ key: c, label: c, count: products.filter((p) => p.category === c).length }))}
            href={(key) => shopUrl({ ...filters, category: key })}
          />
          <FilterGroup
            title="Height"
            current={filters.height}
            options={HEIGHT_BANDS.map((b) => ({ ...b, count: products.filter((p) => inBand(p, b.key)).length }))}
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
            <Link href={shopUrl({ ...filters, max: undefined })} className="mb-6 inline-flex min-h-11 items-center gap-2 rounded-[3px] bg-wall px-4 font-medium hover:text-oxide">
              Up to {Number(filters.max)} cm
              <X size={16} aria-label="Remove this limit" />
            </Link>
          )}
          {found.length > 0 ? (
            <ProductGrid products={found} />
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

function FilterGroup({ title, options, current, href }: {
  title: string;
  options: { key: string; label: string; count: number }[];
  current?: string;
  href: (key?: string) => string;
}) {
  return (
    <div>
      <h2 className="text-lg">{title}</h2>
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
