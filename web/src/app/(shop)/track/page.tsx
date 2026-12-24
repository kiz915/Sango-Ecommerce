import type { Metadata } from "next";
import { PageHead } from "@/components/room";
import { getProducts } from "@/lib/api";
import { lineUp } from "@/lib/plants";
import { FindOrder } from "./find-order";

export const metadata: Metadata = {
  title: "Find your order",
  description: "See where your plants are with your order number and phone number.",
  alternates: { canonical: "/track" },
};

export default async function TrackPage() {
  const plant = lineUp(await getProducts(), 4)[1];
  return (
    <>
      <PageHead title="Find your order" plant={plant}>
        Your order number is in the email we sent you. It starts with SANGO.
      </PageHead>
      <div className="page pt-10">
        <div className="max-w-xl">
          <FindOrder />
        </div>
      </div>
    </>
  );
}
