import type { Metadata } from "next";
import { Suspense } from "react";
import { CheckoutForm } from "./checkout-form";

export const metadata: Metadata = {
  title: "Checkout",
  robots: { index: false },
};

export default function CheckoutPage() {
  return (
    <div className="page pt-10">
      <h1 className="text-5xl lg:text-6xl">Checkout</h1>
      <Suspense fallback={<p className="min-h-dvh pt-8 text-muted">Loading your order</p>}>
        <CheckoutForm />
      </Suspense>
    </div>
  );
}
