"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { api, useApi, useBase } from "@/admin/client";
import { OrderTags } from "@/admin/order-tags";
import type { AdminOrder } from "@/admin/types";
import { Check, Field, Form, optional, Select, Waiting, when } from "@/admin/ui";
import { money, sizeLabel } from "@/lib/plants";

const STEPS = [
  ["Order Placed", "Paid, waiting to be packed"],
  ["Packed", "Packed"],
  ["Shipped", "Sent (emails the customer)"],
  ["Delivered", "Delivered (emails the customer)"],
];

export default function OrderPage() {
  const { id } = useParams<{ id: string }>();
  const base = useBase();
  const { data: o, error, setData, reload } = useApi<AdminOrder>(`/orders/${id}`);
  if (!o) return <Waiting error={error} />;

  const phone = o.customerPhone.replace(/\D/g, "").slice(-10);
  const refunded = o.refundedAmount ?? 0;
  const pendingRefund = o.paymentStatus === "Refunding" ? Number(o.refundId?.replace("pending:", "")) : null;
  const canRefund = o.txnId?.startsWith("pay_") && ["Paid", "Partly refunded", "Refund due", "Refunding"].includes(o.paymentStatus);
  const left = o.netTotal - refunded;

  return (
    <>
      <Link href={`${base}/orders`} className="link text-muted print:hidden">
        All orders
      </Link>
      <div className="mb-8 mt-3 flex flex-wrap items-center gap-4">
        <h1 className="text-4xl">{o.orderId}</h1>
        <OrderTags order={o} />
        <button onClick={() => window.print()} className="link ml-auto print:hidden">
          Print packing slip
        </button>
      </div>
      {["Amount mismatch", "Refund due"].includes(o.paymentStatus) && (
        <p className="mb-8 border border-oxide p-4 print:hidden">
          {o.paymentStatus === "Refund due"
            ? "The customer paid after this order was cancelled. Refund it below."
            : "The amount paid is different from the order total. Open this payment in your Razorpay dashboard and settle it there."}
        </p>
      )}

      <div className="grid gap-12 lg:grid-cols-[1.3fr_1fr]">
        <section>
          <h2 className="text-2xl">Plants</h2>
          <ul className="mt-3 divide-y divide-line border-y border-line">
            {o.items.map((i) => (
              <li key={i.id} className="flex justify-between gap-4 py-3">
                <span>
                  <span className="font-semibold">
                    {i.qty} × {i.productName}
                  </span>
                  <span className="block text-muted">{[sizeLabel(i.size), i.productVariant].filter(Boolean).join(", ")}</span>
                </span>
                <span className="tabular-nums print:hidden">{money(i.price * i.qty)}</span>
              </li>
            ))}
          </ul>
          <dl className="mt-3 flex flex-col gap-1.5 tabular-nums print:hidden">
            <Row term="Plants" value={money(o.subtotal)} />
            {Boolean(o.couponDiscount) && <Row term={`Coupon ${o.couponCode}`} value={`−${money(o.couponDiscount!)}`} />}
            <Row term="Delivery" value={o.deliveryFee ? money(o.deliveryFee) : "Free"} />
            {Boolean(o.gstAmount) && <Row term="GST included" value={money(o.gstAmount!)} />}
            <Row term="Total" value={money(o.netTotal)} strong />
            {refunded > 0 && <Row term="Refunded" value={`−${money(refunded)}`} />}
          </dl>
        </section>
        <section>
          <h2 className="text-2xl">Deliver to</h2>
          <address className="mt-3 not-italic">
            <span className="font-semibold">{o.customerName}</span>
            <br />
            {o.shippingAddress}
            {o.landmark && (
              <>
                <br />
                Near {o.landmark}
              </>
            )}
            <br />
            {o.city}, {o.state} {o.pincode}
            <br />
            {phone}
          </address>
          <ul className="mt-4 flex flex-wrap gap-x-5 gap-y-2 print:hidden">
            <li>
              <a className="link" href={`tel:+91${phone}`}>
                Call
              </a>
            </li>
            <li>
              <a className="link" href={`https://wa.me/91${phone}`} target="_blank" rel="noreferrer">
                WhatsApp
              </a>
            </li>
            {o.customerEmail && (
              <li>
                <a className="link" href={`mailto:${o.customerEmail}`}>
                  {o.customerEmail}
                </a>
              </li>
            )}
          </ul>
          <dl className="mt-6 flex flex-col gap-1.5 print:hidden">
            <Row term="Ordered" value={when(o.createdAt)} />
            {o.paidAt && <Row term="Paid" value={when(o.paidAt)} />}
            {o.txnId && <Row term="Razorpay payment" value={o.txnId} />}
            {o.gstin && <Row term="GSTIN" value={o.gstin} />}
          </dl>
        </section>
      </div>

      {STEPS.some(([s]) => s === o.status) && (
        <section className="mt-14 border-t border-line pt-8 print:hidden">
          <h2 className="mb-5 text-2xl">Update delivery</h2>
          <Form
            key={o.status}
            onSave={async (v) => {
              setData(
                await api<AdminOrder>(`/orders/${id}`, "PUT", {
                  status: v.status,
                  courier: optional(v.courier),
                  trackingNumber: optional(v.trackingNumber),
                  trackingUrl: optional(v.trackingUrl),
                  estDeliveryDate: optional(v.estDeliveryDate),
                }),
              );
            }}
          >
            <div className="grid gap-5 sm:grid-cols-2">
              <Select label="State" name="status" defaultValue={o.status}>
                {STEPS.map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </Select>
              <Field label="Expected date" name="estDeliveryDate" defaultValue={o.estDeliveryDate ?? ""} help="Shown to the customer" />
              <Field label="Courier" name="courier" defaultValue={o.courier ?? ""} />
              <Field label="Tracking number" name="trackingNumber" defaultValue={o.trackingNumber ?? ""} />
              <Field
                className="sm:col-span-2"
                label="Tracking link"
                name="trackingUrl"
                type="url"
                placeholder="https://"
                defaultValue={o.trackingUrl ?? ""}
                help="Fill in the courier details before you choose Sent, so they are in the email."
              />
            </div>
          </Form>
        </section>
      )}

      {canRefund && (
        <section className="mt-14 border-t border-line pt-8 print:hidden">
          <h2 className="mb-2 text-2xl">Refund</h2>
          <p className="mb-5 max-w-[60ch]">
            {pendingRefund
              ? `A refund of ${money(pendingRefund)} was started, but Razorpay has not confirmed it. Press the button to finish it. It cannot be paid twice.`
              : "Razorpay sends the money back to the account the customer paid from. This cannot be undone."}
          </p>
          <Form
            key={`${o.status}-${refunded}-${pendingRefund}`}
            button="Refund"
            onSave={async (v) => {
              const amount = Number(v.amount);
              const also = v.cancel === "on" ? ` and cancel the order${v.restock === "on" ? ", putting the plants back in stock" : ""}` : "";
              if (!window.confirm(`Send ${money(amount)} back to ${o.customerName}${also}? This cannot be undone.`)) {
                return "Nothing was refunded";
              }
              try {
                setData(
                  await api<AdminOrder>(`/orders/${id}/refund`, "POST", {
                    amount,
                    alreadyRefunded: refunded,
                    cancel: v.cancel === "on",
                    restock: v.restock === "on",
                  }),
                );
              } catch (e) {
                reload();
                throw e;
              }
              return "Refunded";
            }}
          >
            <Field
              label="Amount in rupees"
              name="amount"
              type="number"
              inputMode="numeric"
              min={1}
              max={left}
              defaultValue={pendingRefund ?? left}
              readOnly={pendingRefund !== null}
              className="max-w-60"
            />
            {o.status !== "Cancelled" && (
              <>
                <Check label="Cancel this order" name="cancel" defaultChecked={["Order Placed", "Packed"].includes(o.status)} />
                <Check
                  label="Put the plants back in stock"
                  name="restock"
                  defaultChecked={["Order Placed", "Packed"].includes(o.status)}
                  help="Works only together with cancelling. Leave it off if the plants are damaged or with the customer."
                />
              </>
            )}
          </Form>
        </section>
      )}
    </>
  );
}

function Row({ term, value, strong }: { term: string; value: string; strong?: boolean }) {
  return (
    <div className={`flex justify-between gap-6 ${strong ? "text-xl font-semibold" : ""}`}>
      <dt className={strong ? "" : "text-muted"}>{term}</dt>
      <dd className="break-all text-right">{value}</dd>
    </div>
  );
}
