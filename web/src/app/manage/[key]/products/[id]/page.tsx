import { ProductEditor } from "./editor";

// The plant itself is loaded in the browser, after sign-in. Next.js needs one example address.
export const generateStaticParams = () => [{ id: "new" }];

export default function ProductPage() {
  return <ProductEditor />;
}
