import type { Metadata } from "next";
import { FindOrder } from "./find-order";

export const metadata: Metadata = {
  title: "Find your order",
  description: "See where your plants are with your order number and phone number.",
  alternates: { canonical: "/track" },
};

export default function TrackPage() {
  return (
    <div className="page max-w-xl pt-12">
      <h1 className="text-[clamp(2.5rem,5vw,4rem)]">Find your order</h1>
      <p className="mb-8 mt-4 text-lg">Your order number is in the email we sent you. It starts with SANGO.</p>
      <FindOrder />
    </div>
  );
}
