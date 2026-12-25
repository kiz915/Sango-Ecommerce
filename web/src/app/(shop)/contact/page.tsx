import type { Metadata } from "next";
import { PageHead } from "@/components/room";
import { getProducts, getShop } from "@/lib/api";
import { lineUp } from "@/lib/plants";
import { ContactForm } from "./contact-form";

export const metadata: Metadata = {
  title: "Contact us",
  description: "Call, message or write to us about an order, a plant, or plants for your office.",
  alternates: { canonical: "/contact" },
};

export default async function ContactPage() {
  const [shop, products] = await Promise.all([getShop(), getProducts()]);
  const ways = [
    shop.phone && ["Phone", shop.phone, `tel:${shop.phone.replace(/[^\d+]/g, "")}`],
    shop.whatsapp && ["WhatsApp", "Send a message", `https://wa.me/${shop.whatsapp}`],
    shop.email && ["Email", shop.email, `mailto:${shop.email}`],
    shop.instagram && ["Instagram", "See our photos", shop.instagram],
  ].filter(Boolean) as [string, string, string][];
  return (
    <>
      <PageHead title="Contact us" plant={lineUp(products, 4)[2]}>
        About an order, include your order number. For many plants at once, tell us which ones and how many.
      </PageHead>
      <div className="page grid gap-x-20 gap-y-12 pt-12 lg:grid-cols-2">
        <div>
          <dl className="border-t border-line">
            {ways.map(([term, text, href]) => (
              <div key={term} className="flex gap-6 border-b border-line py-3">
                <dt className="w-24 shrink-0 text-muted">{term}</dt>
                <dd className="min-w-0 break-words">
                  <a href={href} className="link">
                    {text}
                  </a>
                </dd>
              </div>
            ))}
            {shop.address && (
              <div className="flex gap-6 border-b border-line py-3">
                <dt className="w-24 shrink-0 text-muted">Address</dt>
                <dd>{shop.address}</dd>
              </div>
            )}
          </dl>
        </div>
        <ContactForm />
      </div>
    </>
  );
}
