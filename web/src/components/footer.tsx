import Link from "next/link";
import { getPages, getShop } from "@/lib/api";

export async function Footer() {
  const [shop, pages] = await Promise.all([getShop(), getPages()]);
  const links = [
    ["/shop", "All plants"],
    ["/track", "Find your order"],
    ["/contact", "Contact us"],
    ...pages.map((p) => [`/${p.slug}`, p.title]),
  ];
  return (
    <footer className="mt-24 bg-ink text-white">
      <div className="page flex flex-col gap-10 py-14 md:flex-row md:justify-between">
        <div className="max-w-sm">
          <p className="text-2xl font-semibold">{shop.name}</p>
          <p className="mt-2 opacity-80">{shop.address}</p>
        </div>
        <ul className="grid gap-x-12 gap-y-1 self-start sm:grid-cols-2">
          {links.map(([href, text]) => (
            <li key={href}>
              <Link href={href} className="inline-block py-1.5 hover:underline">
                {text}
              </Link>
            </li>
          ))}
        </ul>
        <ul className="flex flex-col gap-1">
          {shop.phone && <Contact href={`tel:${shop.phone.replace(/[^\d+]/g, "")}`} text={shop.phone} />}
          {shop.whatsapp && <Contact href={`https://wa.me/${shop.whatsapp}`} text="WhatsApp" />}
          {shop.email && <Contact href={`mailto:${shop.email}`} text={shop.email} />}
          {shop.instagram && <Contact href={shop.instagram} text="Instagram" />}
        </ul>
      </div>
    </footer>
  );
}

function Contact({ href, text }: { href: string; text: string }) {
  return (
    <li>
      <a href={href} className="inline-block py-1.5 hover:underline">
        {text}
      </a>
    </li>
  );
}
