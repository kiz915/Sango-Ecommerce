import Link from "next/link";
import { LineUp } from "@/components/line-up";
import { ProductGrid } from "@/components/product-card";
import { getProducts, getShop } from "@/lib/api";
import { filterProducts, HEIGHT_BANDS, heightOf, inBand, lineUp, money, plural, shopUrl } from "@/lib/plants";

export default async function Home() {
  const [products, shop] = await Promise.all([getProducts(), getShop()]);
  const plants = lineUp(products, 7).reverse();
  const heights = products.map(heightOf).filter((h) => h !== null);
  // Plants already in the line-up are not repeated
  const small = filterProducts(products.filter((p) => !plants.includes(p)), { height: HEIGHT_BANDS[0].key, sort: "price-low" }).slice(0, 8);

  return (
    <>
      <section className="bg-wall">
        <div className="page relative z-10 pb-6 pt-8 lg:-mb-64 lg:pt-14">
          <h1 className="max-w-[13ch] text-[clamp(2.6rem,5.6vw,4.75rem)] leading-[1]">Find the tree that fits your corner.</h1>
          <p className="mt-5 max-w-[38ch] text-lg text-muted">
            {plural(products.length, "artificial plant")}, from {Math.min(...heights)} cm to {Math.max(...heights)} cm. These are
            drawn to scale. Slide to the height of your space to see what fits.
          </p>
          <Link href="/shop" className="btn mt-7">
            Shop all plants
          </Link>
        </div>
        {plants.length > 0 && <LineUp plants={plants} heights={heights} />}
      </section>

      <section className="page pt-20">
        <h2 className="text-4xl">Shop by height</h2>
        <ul className="mt-8 divide-y divide-line border-y border-line">
          {HEIGHT_BANDS.map((band) => {
            const inThis = products.filter((p) => inBand(p, band.key));
            if (inThis.length === 0) return null;
            return (
              <li key={band.key}>
                <Link
                  href={shopUrl({ height: band.key })}
                  className="group grid gap-x-6 gap-y-1 py-6 sm:grid-cols-[1fr_1.2fr_auto] sm:items-baseline"
                >
                  <span className="text-2xl font-semibold group-hover:text-oxide">{band.label}</span>
                  <span className="text-muted">{band.use}</span>
                  <span>
                    {plural(inThis.length, "plant")} from {money(Math.min(...inThis.map((p) => p.price)))}
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      </section>

      <section className="page pt-20">
        <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
          <h2 className="text-4xl">Small enough for a desk</h2>
          <Link href={shopUrl({ height: HEIGHT_BANDS[0].key })} className="link py-2 font-medium">
            See all small plants
          </Link>
        </div>
        <ProductGrid products={small} />
      </section>

      <section className="page pt-24">
        <dl className="grid gap-10 bg-wall p-8 md:grid-cols-3 md:p-12">
          <Fact term="Delivery">
            {shop.deliveryFee === 0
              ? "Free on every order."
              : `Free on orders of ${money(shop.freeDeliveryAbove)} or more. ${money(shop.deliveryFee)} on smaller orders.`}
          </Fact>
          <Fact term="Arrives in">About {plural(shop.deliveryDays, "day")} after your payment is confirmed.</Fact>
          <Fact term="Payment">UPI, card or net banking on Razorpay&rsquo;s secure page.</Fact>
        </dl>
      </section>
    </>
  );
}

function Fact({ term, children }: { term: string; children: React.ReactNode }) {
  return (
    <div>
      <dt className="text-xl font-semibold">{term}</dt>
      <dd className="mt-2 text-muted">{children}</dd>
    </div>
  );
}
