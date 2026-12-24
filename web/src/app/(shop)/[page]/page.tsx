import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Prose } from "@/components/prose";
import { PageHead } from "@/components/room";
import { getPage, getPages, getProducts, getShop } from "@/lib/api";
import { lineUp, money, plural } from "@/lib/plants";

// Finished before it is sent, so an unknown address is a real 404
export const ensureStatic = "navigation";

export async function generateStaticParams() {
  return (await getPages()).map(({ slug }) => ({ page: slug }));
}

export async function generateMetadata({ params }: PageProps<"/[page]">): Promise<Metadata> {
  const page = await getPage((await params).page);
  return page ? { title: page.title, alternates: { canonical: `/${page.slug}` } } : {};
}

export default async function TextPage({ params }: PageProps<"/[page]">) {
  const { page: slug } = await params;
  const [page, shop, products, pages] = await Promise.all([getPage(slug), getShop(), getProducts(), getPages()]);
  if (!page) notFound();
  // Each page gets its own plant
  const plants = lineUp(products, Math.max(2, pages.length));
  const plant = plants[pages.findIndex((p) => p.slug === slug) % plants.length];
  return (
    <>
      <PageHead title={page.title} plant={plant} />
      <div className="page pt-10">
        {slug === "delivery" && (
          <p className="mb-6 max-w-[45ch] bg-wall p-6 text-xl">
            {shop.deliveryFee === 0
              ? "Delivery is free"
              : `Delivery costs ${money(shop.deliveryFee)}, and is free on orders of ${money(shop.freeDeliveryAbove)} or more`}
            . Plants arrive about {plural(shop.deliveryDays, "day")} after payment.
          </p>
        )}
        <Prose>{page.body}</Prose>
        <p className="mt-12 text-muted">
          Questions?{" "}
          <Link href="/contact" className="link">
            Contact us
          </Link>
        </p>
      </div>
    </>
  );
}
