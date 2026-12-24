import { OrderDetails } from "./order";

// The order itself is loaded in the browser, after sign-in. Next.js needs one example address.
export const generateStaticParams = () => [{ id: "-" }];

export default function OrderPage() {
  return <OrderDetails />;
}
