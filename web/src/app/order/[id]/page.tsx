import type { Metadata } from "next";
import { Suspense } from "react";
import { getShop } from "@/lib/api";
import { OrderStatus } from "./order-status";

export const metadata: Metadata = { title: "Your order", robots: { index: false } };

export default async function OrderPage() {
  const shop = await getShop();
  return (
    <div className="page max-w-3xl pt-12">
      <Suspense fallback={<p className="min-h-dvh text-muted">Loading your order</p>}>
        <OrderStatus shopPhone={shop.phone} />
      </Suspense>
    </div>
  );
}
