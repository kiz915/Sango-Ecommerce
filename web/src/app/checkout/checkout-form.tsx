"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { type ComponentProps, useEffect, useMemo, useState } from "react";
import { useCart, useQuote } from "@/lib/cart";
import { CART_ORDER_KEY } from "@/lib/order";
import { money, sizeLabel } from "@/lib/plants";
import type { CartItem, Order } from "@/lib/types";

const STATES = [
  "Andaman and Nicobar Islands", "Andhra Pradesh", "Arunachal Pradesh", "Assam", "Bihar", "Chandigarh", "Chhattisgarh",
  "Dadra and Nagar Haveli and Daman and Diu", "Delhi", "Goa", "Gujarat", "Haryana", "Himachal Pradesh",
  "Jammu and Kashmir", "Jharkhand", "Karnataka", "Kerala", "Ladakh", "Lakshadweep", "Madhya Pradesh", "Maharashtra",
  "Manipur", "Meghalaya", "Mizoram", "Nagaland", "Odisha", "Puducherry", "Punjab", "Rajasthan", "Sikkim", "Tamil Nadu",
  "Telangana", "Tripura", "Uttar Pradesh", "Uttarakhand", "West Bengal",
];
const TRY_KEY = "sf-checkout";

type Errors = Record<string, string>;

export function CheckoutForm() {
  const params = useSearchParams();
  const router = useRouter();
  const cart = useCart();
  const buy = params.get("buy");
  const buyQty = Math.max(1, Number.parseInt(params.get("qty") ?? "1", 10) || 1);
  // "Buy now" orders one plant and leaves the cart alone
  const items = useMemo<CartItem[]>(() => (buy ? [{ slug: buy, qty: buyQty }] : cart), [buy, buyQty, cart]);

  const [coupon, setCoupon] = useState("");
  const [couponDraft, setCouponDraft] = useState("");
  const [email, setEmail] = useState("");
  const [errors, setErrors] = useState<Errors>({});
  const [sending, setSending] = useState(false);
  const { quote, failed } = useQuote(items, coupon, email);

  // Coming back from the payment page can restore this page exactly as it was left, with the button disabled
  useEffect(() => {
    const wake = () => setSending(false);
    window.addEventListener("pageshow", wake);
    return () => window.removeEventListener("pageshow", wake);
  }, []);

  if (items.length === 0) {
    return (
      <div className="mt-8 flex flex-col items-start gap-5">
        <p>Your cart is empty.</p>
        <Link href="/shop" className="btn">
          Browse plants
        </Link>
      </div>
    );
  }

  const short = quote?.lines.find((l) => l.available < l.qty);
  const missing = quote !== null && quote.lines.length < items.length;

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const details = Object.fromEntries([...new FormData(form)].map(([k, v]) => [k, String(v).trim()]));
    const body = {
      ...details,
      phone: details.phone.replace(/\D/g, "").replace(/^(?:91|0)(?=\d{10}$)/, ""),
      gstin: (details.gstin ?? "").toUpperCase(),
      couponCode: quote?.couponCode ?? "",
      items,
    };
    setSending(true);
    setErrors({});
    try {
      let result = await placeOrder(body, false);
      // The same order was sent before and has since expired: start a new one
      if (result.order?.status === "Cancelled") result = await placeOrder(body, true);
      if (result.order) {
        if (!buy) sessionStorage.setItem(CART_ORDER_KEY, result.order.id);
        if (result.order.paymentUrl) window.location.assign(result.order.paymentUrl);
        else router.push(`/order/${result.order.id}`);
        return; // stays disabled while the payment page opens
      }
      setErrors(result.errors);
      const first = [...form.elements].find((el) => (el as HTMLInputElement).name in result.errors) as HTMLElement | undefined;
      first?.focus();
    } catch {
      setErrors({ form: "We could not reach the shop. Check your connection and try again. You have not been charged." });
    }
    setSending(false);
  }

  return (
    <div className="mt-8 grid gap-12 lg:grid-cols-[1.4fr_1fr]">
      <form id="checkout" onSubmit={submit} noValidate className="order-last flex flex-col gap-10 lg:order-none">
        <fieldset className="grid gap-5 sm:grid-cols-2">
          <legend className="mb-5 text-2xl font-semibold">Contact</legend>
          <Field className="sm:col-span-2" label="Full name" name="name" autoComplete="name" errors={errors} />
          <Field label="Mobile number" name="phone" type="tel" autoComplete="tel" errors={errors} />
          <Field label="Email" name="email" type="email" autoComplete="email" errors={errors} onBlur={(e) => setEmail(e.target.value.trim())} />
        </fieldset>
        <fieldset className="grid gap-5 sm:grid-cols-2">
          <legend className="mb-5 text-2xl font-semibold">Delivery address</legend>
          <Field className="sm:col-span-2" label="House, street and area" name="address" autoComplete="street-address" errors={errors} />
          <Field className="sm:col-span-2" label="Landmark (optional)" name="landmark" errors={errors} />
          <Field label="Pincode" name="pincode" inputMode="numeric" maxLength={6} autoComplete="postal-code" errors={errors} />
          <Field label="City" name="city" autoComplete="address-level2" errors={errors} />
          <div>
            <label htmlFor="state" className="mb-1.5 block font-medium">
              State
            </label>
            <select id="state" name="state" autoComplete="address-level1" defaultValue="" className="field" {...invalid("state", errors)}>
              <option value="" disabled>
                Choose a state
              </option>
              {STATES.map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
            <FieldError name="state" errors={errors} />
          </div>
          {quote !== null && quote.gstIncluded > 0 && (
            <Field label="GSTIN (optional, for business)" name="gstin" autoCapitalize="characters" errors={errors} />
          )}
        </fieldset>
        <div className="flex flex-col gap-3">
          {errors.form && (
            <p role="alert" className="border-l-4 border-oxide bg-wall p-4">
              {errors.form}
            </p>
          )}
          <button className="btn w-full text-lg" disabled={sending || !quote || quote.total <= 0 || missing || Boolean(short)}>
            {sending ? "Opening the payment page" : quote ? `Proceed to payment, ${money(quote.total)}` : "Proceed to payment"}
          </button>
          <p className="text-muted">You will pay by UPI, card or net banking on Razorpay&rsquo;s page, then come back here.</p>
        </div>
      </form>

      <section aria-labelledby="summary" className="self-start bg-wall p-6 lg:sticky lg:top-6 lg:p-8">
        <h2 id="summary" className="text-2xl">
          Your order
        </h2>
        {failed && (
          <p role="alert" className="mt-4">
            We could not load prices. Refresh the page to try again.
          </p>
        )}
        {quote && (
          <>
            <ul className="mt-5 flex flex-col gap-4">
              {quote.lines.map((l) => (
                <li key={l.slug} className="flex justify-between gap-4">
                  <div>
                    <p className="font-semibold">{l.name}</p>
                    <p className="text-muted">
                      {sizeLabel(l.size)}, quantity {l.qty}
                    </p>
                    {l.available < l.qty && (
                      <p className="text-oxide">
                        {l.available === 0 ? "Sold out." : `Only ${l.available} left.`} Change the quantity to continue.
                      </p>
                    )}
                  </div>
                  <p className="tabular-nums">{money(l.price * l.qty)}</p>
                </li>
              ))}
            </ul>
            {missing && <p className="mt-4 text-oxide">A plant in your order is no longer sold. Remove it from your cart to continue.</p>}

            <form
              className="mt-6"
              onSubmit={(e) => {
                e.preventDefault();
                setCoupon(couponDraft.trim());
              }}
            >
              <label htmlFor="coupon" className="mb-1.5 block font-medium">
                Coupon code
              </label>
              <div className="flex gap-2">
                <input
                  id="coupon"
                  className="field uppercase"
                  autoComplete="off"
                  value={couponDraft}
                  onChange={(e) => setCouponDraft(e.target.value)}
                />
                <button className="btn btn-quiet">Apply</button>
              </div>
              {quote.couponMessage && (
                <p role="status" className={`mt-2 ${quote.couponCode ? "text-leaf" : "text-oxide"}`}>
                  {quote.couponMessage}
                </p>
              )}
            </form>

            <dl className="mt-6 flex flex-col gap-2 border-t border-line pt-5 tabular-nums">
              <Row term="Subtotal" value={money(quote.subtotal)} />
              {quote.couponDiscount > 0 && <Row term={`Coupon ${quote.couponCode}`} value={`−${money(quote.couponDiscount)}`} />}
              <Row term="Delivery" value={quote.deliveryFee === 0 ? "Free" : money(quote.deliveryFee)} />
              <div className="mt-2 flex justify-between border-t border-line pt-4 text-xl font-semibold">
                <dt>Total</dt>
                <dd>{money(quote.total)}</dd>
              </div>
              {quote.gstIncluded > 0 && <Row term="GST included" value={money(quote.gstIncluded)} />}
            </dl>
          </>
        )}
      </section>
    </div>
  );
}

async function placeOrder(body: object, fresh: boolean): Promise<{ order?: Order; errors: Errors }> {
  const res = await fetch("/api/checkout", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ ...body, idempotencyKey: keyFor(JSON.stringify(body), fresh) }),
  });
  const data = await res.json().catch(() => ({}));
  if (res.ok) return { order: data, errors: {} };
  if (data.errors) return { errors: data.errors };
  if (res.status === 429) return { errors: { form: "Too many tries. Wait a minute, then try again." } };
  return { errors: { form: data.error ?? "Your order could not be placed. You have not been charged. Try again." } };
}

/** One key per exact order, so a double click or a retry can never create it twice. */
function keyFor(body: string, fresh: boolean) {
  const saved = JSON.parse(sessionStorage.getItem(TRY_KEY) ?? "{}") as { body?: string; key?: string };
  if (!fresh && saved.body === body && saved.key) return saved.key;
  const key = crypto.randomUUID();
  sessionStorage.setItem(TRY_KEY, JSON.stringify({ body, key }));
  return key;
}

const invalid = (name: string, errors: Errors) =>
  errors[name] ? { "aria-invalid": true, "aria-describedby": `${name}-error` } : {};

function FieldError({ name, errors }: { name: string; errors: Errors }) {
  return errors[name] ? (
    <p id={`${name}-error`} className="mt-1.5 text-oxide">
      {errors[name]}
    </p>
  ) : null;
}

function Field({ label, name, errors, className, ...input }: { label: string; name: string; errors: Errors } & ComponentProps<"input">) {
  return (
    <div className={className}>
      <label htmlFor={name} className="mb-1.5 block font-medium">
        {label}
      </label>
      <input id={name} name={name} className="field" {...invalid(name, errors)} {...input} />
      <FieldError name={name} errors={errors} />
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
