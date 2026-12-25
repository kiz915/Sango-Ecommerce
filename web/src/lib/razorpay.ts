import type { Order } from "@/lib/types";

const SCRIPT = "https://checkout.razorpay.com/v1/checkout.js";
const BRAND = "#8a3324";

type Success = { razorpay_payment_id: string; razorpay_order_id: string; razorpay_signature: string };
type Window_ = Window & {
  Razorpay?: new (options: object) => {
    open(): void;
    on(event: "payment.failed", handler: () => void): void;
  };
};
export type Customer = { name?: string; email?: string; contact?: string };

let loading: Promise<void> | null = null;

/** Safe to call early, so the window opens without a wait. A failed load is tried again next time. */
export function loadRazorpay() {
  loading ??= new Promise<void>((resolve, reject) => {
    const script = document.createElement("script");
    script.src = SCRIPT;
    script.onload = () => resolve();
    script.onerror = () => {
      loading = null;
      script.remove();
      reject(new Error("Razorpay did not load"));
    };
    document.head.append(script);
  });
  return loading;
}

/**
 * Opens Razorpay's window for an unpaid order. Ends with paid: true once the customer has paid, and with
 * paid: false when they close the window. The server decides whether the order counts as paid.
 */
export async function pay(order: Order, customer: Customer = {}): Promise<{ paid: boolean; failed?: boolean }> {
  const payment = order.payment;
  if (!payment) throw new Error("This order cannot be paid");
  await loadRazorpay();
  const Razorpay = (window as Window_).Razorpay;
  if (!Razorpay) throw new Error("Razorpay did not load");

  return new Promise((resolve) => {
    let failed = false;
    const box = new Razorpay({
      key: payment.key,
      order_id: payment.razorpayOrderId,
      amount: payment.amount,
      currency: "INR",
      name: "Sango Fiora",
      description: `Order ${order.orderId}`,
      prefill: customer,
      theme: { color: BRAND },
      timeout: payment.secondsLeft,
      handler: async (result: Success) => {
        // If this does not arrive, the order page and Razorpay's own message to the server still confirm the payment
        await fetch(`/api/orders/${order.id}/payment`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            razorpay_payment_id: result.razorpay_payment_id,
            razorpay_order_id: result.razorpay_order_id,
            razorpay_signature: result.razorpay_signature,
          }),
        }).catch(() => null);
        resolve({ paid: true });
      },
      modal: { ondismiss: () => resolve({ paid: false, failed }) },
    });
    // Razorpay explains the reason in its window and offers another try
    box.on("payment.failed", () => {
      failed = true;
    });
    box.open();
  });
}
