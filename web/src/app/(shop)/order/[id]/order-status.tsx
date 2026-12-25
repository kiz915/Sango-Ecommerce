"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { ReviewForm } from "./review-form";
import { clearCart } from "@/lib/cart";
import { CART_ORDER_KEY } from "@/lib/order";
import { money, sizeLabel } from "@/lib/plants";
import { pay } from "@/lib/razorpay";
import type { Order } from "@/lib/types";

const POLL_MS = 4000;
const PENDING = "Pending Payment";
const TITLES: Record<string, string> = {
  Packed: "Your plants are packed",
  Shipped: "Your plants are on the way",
  Delivered: "Your plants were delivered",
};

export function OrderStatus({ shopPhone }: { shopPhone: string | null }) {
  const { id } = useParams<{ id: string }>();
  const [order, setOrder] = useState<Order | null>(null);
  const [problem, setProblem] = useState<"missing" | "offline" | null>(null);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    let stopped = false;
    async function check() {
      let again = true;
      try {
        const res = await fetch(`/api/orders/${encodeURIComponent(id)}`, { cache: "no-store" });
        if (stopped) return;
        if (res.status === 404 || res.status === 400) {
          setProblem("missing");
          again = false;
        } else if (res.ok) {
          const next: Order = await res.json();
          if (stopped) return;
          setOrder(next);
          setProblem(null);
          again = next.status === PENDING;
          if (next.paymentStatus === "Paid" && sessionStorage.getItem(CART_ORDER_KEY) === next.id) {
            sessionStorage.removeItem(CART_ORDER_KEY);
            clearCart();
          }
        } else setProblem("offline");
      } catch {
        if (!stopped) setProblem("offline");
      }
      if (again && !stopped) timer = setTimeout(check, POLL_MS);
    }
    check();
    return () => {
      stopped = true;
      clearTimeout(timer);
    };
  }, [id]);

  if (problem === "missing") {
    return (
      <Message title="We could not find this order">
        <p>Check that you opened the full link{shopPhone && `, or call us on ${shopPhone}`}.</p>
        <Link href="/shop" className="btn">
          Browse plants
        </Link>
      </Message>
    );
  }
  if (!order) {
    return <p className="min-h-dvh text-muted">{problem ? "We cannot reach the shop. Trying again." : "Loading your order"}</p>;
  }

  return (
    <>
      <div role="status">
        <State order={order} shopPhone={shopPhone} />
      </div>
      <section aria-labelledby="items" className="mt-12">
        <h2 id="items" className="text-2xl">
          Order {order.orderId}
        </h2>
        <ul className="mt-4 divide-y divide-line border-y border-line">
          {order.items.map((i) => (
            <li key={i.slug} className="flex justify-between gap-4 py-4">
              <div>
                <p className="font-semibold">{i.name}</p>
                <p className="text-muted">
                  {sizeLabel(i.size)}, quantity {i.qty}
                </p>
              </div>
              <div className="text-right">
                <p className="tabular-nums">{money(i.price * i.qty)}</p>
                {order.status === "Delivered" && <ReviewForm orderId={order.id} slug={i.slug} name={i.name} done={order.reviewed.includes(i.slug)} />}
              </div>
            </li>
          ))}
        </ul>
        <dl className="mt-4 flex flex-col gap-2 tabular-nums">
          {order.couponDiscount > 0 && <Row term="Coupon" value={`−${money(order.couponDiscount)}`} />}
          <Row term="Delivery" value={order.deliveryFee === 0 ? "Free" : money(order.deliveryFee)} />
          <div className="flex justify-between text-xl font-semibold">
            <dt>Total</dt>
            <dd>{money(order.total)}</dd>
          </div>
        </dl>
      </section>
    </>
  );
}

function State({ order, shopPhone }: { order: Order; shopPhone: string | null }) {
  const contact = shopPhone ? ` Call us on ${shopPhone} with your order number.` : "";

  if (order.paymentStatus === "Amount mismatch" || order.paymentStatus === "Refund due") {
    return (
      <Message title="We received your payment, but need to check it">
        <p>
          {order.paymentStatus === "Refund due"
            ? "It arrived after this order had closed, so you are due a refund."
            : "The amount does not match this order."}
          {contact}
        </p>
      </Message>
    );
  }
  if (order.status === PENDING) {
    return (
      <Message title="Waiting for your payment">
        <p>If you have just paid, this page updates by itself in a few moments. Do not pay twice.</p>
        {order.payment && <PayNow order={order} />}
      </Message>
    );
  }
  if (order.refunded > 0 && order.refunded >= order.total) {
    return (
      <Message title="This order was refunded">
        <p>
          We sent {money(order.refunded)} back to the account you paid from. Your bank decides how many days it takes to appear.
        </p>
      </Message>
    );
  }
  if (order.status === "Cancelled" && order.paymentStatus !== "Pending") {
    return (
      <Message title="This order was cancelled">
        <p>{order.refunded > 0 ? `We refunded ${money(order.refunded)}.` : "We will contact you about your payment."}{contact}</p>
      </Message>
    );
  }
  if (order.status === "Cancelled") {
    return (
      <Message title="This order was cancelled">
        <p>Payment was not completed in time, so the plants went back on sale. You can order again.</p>
        <Link href="/shop" className="btn">
          Browse plants
        </Link>
      </Message>
    );
  }
  return (
    <>
      <svg viewBox="0 0 48 48" aria-hidden className="draw mb-5 size-16 fill-none stroke-leaf stroke-3">
        <circle cx="24" cy="24" r="21" pathLength="1" />
        <path d="m14.5 24.5 6.5 6.5 12.5-13" pathLength="1" />
      </svg>
      <Message title={order.status === "Order Placed" ? `Order placed. Thank you, ${order.firstName}.` : TITLES[order.status] ?? order.status}>
        {order.status === "Delivered" ? (
          <p>If a plant arrived damaged, send us a photo within 24 hours.{contact}</p>
        ) : (
          <p>
            We received your payment of {money(order.total)}. Your plants are going to {order.city}
            {order.estimatedDelivery && ` and should arrive by ${order.estimatedDelivery}`}.
          </p>
        )}
        {order.courier && order.status !== "Delivered" && (
          <p>
            Sent with {order.courier}
            {order.trackingNumber && `, tracking number ${order.trackingNumber}`}.
          </p>
        )}
        {order.trackingUrl && order.status !== "Delivered" && (
          <a href={order.trackingUrl} className="btn" rel="noreferrer" target="_blank">
            Follow the parcel
          </a>
        )}
        {order.refunded > 0 && <p>We refunded {money(order.refunded)} of this order.</p>}
        <p className="text-muted">Save this page&rsquo;s link to check on your order.</p>
      </Message>
    </>
  );
}

function PayNow({ order }: { order: Order }) {
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");
  return (
    <>
      <button
        className="btn btn-quiet"
        disabled={busy}
        onClick={async () => {
          setBusy(true);
          setProblem("");
          try {
            const done = await pay(order);
            if (done.paid) return; // this page asks for the result by itself
            if (done.failed) setProblem("The payment did not go through. You can try again.");
          } catch {
            setProblem("The payment window could not be opened. Check your connection and try again.");
          }
          setBusy(false);
        }}
      >
        {busy ? "Checking your payment" : "I have not paid yet, pay now"}
      </button>
      {problem && <p className="text-oxide">{problem}</p>}
    </>
  );
}

function Message({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col items-start gap-4 text-lg">
      <h1 className="text-[clamp(2.25rem,5vw,3.25rem)]">{title}</h1>
      {children}
    </div>
  );
}

function Row({ term, value }: { term: string; value: string }) {
  return (
    <div className="flex justify-between">
      <dt className="text-muted">{term}</dt>
      <dd>{value}</dd>
    </div>
  );
}
