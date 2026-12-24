import { Tag } from "./ui";

const STATUS: Record<string, string> = { "Order Placed": "To pack", "Pending Payment": "Not paid", Shipped: "Sent" };
/** "Paid" and "not paid yet" already show in the order state. */
const QUIET = ["Paid", "Pending"];

export function OrderTags({ order: o }: { order: { status: string; paymentStatus: string } }) {
  return (
    <span className="flex gap-2">
      <Tag tone={o.status === "Delivered" ? "good" : "plain"}>{STATUS[o.status] ?? o.status}</Tag>
      {!QUIET.includes(o.paymentStatus) && <Tag tone={o.paymentStatus.endsWith("efunded") ? "plain" : "bad"}>{o.paymentStatus}</Tag>}
    </span>
  );
}
