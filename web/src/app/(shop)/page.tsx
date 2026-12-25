import { Daylight } from "@/components/daylight";
import { LineUp } from "@/components/line-up";
import { ProductGrid } from "@/components/product-card";
import { Sun } from "@/components/room";
import { Rooms } from "@/components/rooms";
import { YourWall } from "@/components/your-wall";
import { getProducts, getShop } from "@/lib/api";
import { filterProducts, HEIGHT_BANDS, heightOf, lineUp, money, plural, shopUrl, showpiece } from "@/lib/plants";
import Link from "next/link";

export default async function Home() {
  const [products, shop] = await Promise.all([getProducts(), getShop()]);
  const plants = lineUp(products, 7);
  const heights = products.map(heightOf).filter((h) => h !== null);
  const star = showpiece(products);
  // Plants already shown above are not repeated
  const small = filterProducts(
    products.filter((p) => p.images.length > 0 && !plants.includes(p)),
    { height: HEIGHT_BANDS[0].key, sort: "price-low" },
  ).slice(0, 8);

  return (
    <>
      {star ? (
        <Daylight plant={star} count={products.length} heights={heights} />
      ) : (
        <h1 className="page py-16 text-6xl">Artificial plants and trees</h1>
      )}

      {plants.length > 0 && <YourWall plants={plants} />}

      <section aria-labelledby="types" className="pt-16">
        <h2 id="types" className="page mb-8 text-5xl lg:text-6xl">
          Find your kind
        </h2>
        <Rooms products={products} />
      </section>

      {plants.length > 0 && (
        <section aria-labelledby="fit" className="mt-24 bg-wall pt-14">
          <div className="page mb-6 lg:mb-0">
            <h2 id="fit" className="text-5xl lg:text-6xl">
              How much space do you have?
            </h2>
            <p className="mt-4 max-w-[42ch] text-lg text-muted">Slide to the height of your space. Plants that are too tall fade away.</p>
          </div>
          <LineUp plants={plants.toReversed()} heights={heights} />
        </section>
      )}

      {small.length > 0 && (
        <section className="page pt-24">
          <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
            <h2 className="text-5xl">Small enough for a desk</h2>
            <Link href={shopUrl({ height: HEIGHT_BANDS[0].key })} className="link py-2 font-medium">
              See all small plants
            </Link>
          </div>
          <ProductGrid products={small} />
        </section>
      )}

      <section aria-label="Delivery and payment" className="room sunlit -mb-24 mt-24 [--floor:3.5rem]">
        <Sun />
        <dl className="page relative z-10 grid gap-10 pb-28 pt-16 md:grid-cols-3 lg:pb-36 lg:pt-24">
          <Fact term="Delivery">
            {shop.deliveryFee === 0
              ? "Free on every order."
              : `Free on orders of ${money(shop.freeDeliveryAbove)} or more. ${money(shop.deliveryFee)} on smaller orders.`}
          </Fact>
          <Fact term="Arrives in">About {plural(shop.deliveryDays, "day")} after your payment is confirmed.</Fact>
          <Fact term="Payment">UPI, card or net banking in Razorpay&rsquo;s secure window.</Fact>
        </dl>
      </section>
    </>
  );
}

function Fact({ term, children }: { term: string; children: React.ReactNode }) {
  return (
    <div className="rise-in">
      <dt className="display text-4xl">{term}</dt>
      <dd className="mt-3 max-w-[32ch] text-lg">{children}</dd>
    </div>
  );
}
