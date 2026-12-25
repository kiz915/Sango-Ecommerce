import { Search } from "lucide-react";
import Form from "next/form";
import Image from "next/image";
import Link from "next/link";
import { getProducts, getShop } from "@/lib/api";
import { shopUrl } from "@/lib/plants";
import logo from "../../public/logo.png";
import { CartButton } from "./cart-button";

export async function Header() {
  const [products, shop] = await Promise.all([getProducts(), getShop()]);
  const categories = [...new Set(products.map((p) => p.category))].sort();
  return (
    <header className="z-30 border-b border-line bg-paper md:sticky md:top-0 md:flex md:h-(--header) md:items-center">
      <div className="page flex flex-wrap items-center gap-x-4 gap-y-2 py-3 md:gap-x-8 md:flex-nowrap">
        <Link href="/" className="shrink-0">
          <Image src={logo} alt={`${shop.name} home`} className="h-11 w-auto" priority />
        </Link>
        <nav aria-label="Shop" className="order-last w-full min-w-0 md:order-none md:w-auto md:flex-1">
          <ul className="scroll-x -mx-3 flex font-medium">
            <li>
              <Link href="/shop" className="block whitespace-nowrap px-3 py-2 hover:text-oxide">
                All plants
              </Link>
            </li>
            {categories.map((category) => (
              <li key={category}>
                <Link href={shopUrl({ category })} className="block whitespace-nowrap px-3 py-2 hover:text-oxide">
                  {category}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <Form action="/shop" role="search" className="relative ml-auto min-w-0 flex-1 md:max-w-60">
          <label htmlFor="search" className="sr-only">
            Search plants
          </label>
          <input
            id="search"
            name="q"
            type="search"
            placeholder="Search"
            className="h-11 w-full rounded-[3px] bg-wall pl-3 pr-11 placeholder:text-muted"
          />
          <button aria-label="Search" className="absolute inset-y-0 right-0 grid w-11 place-items-center">
            <Search size={18} aria-hidden />
          </button>
        </Form>
        <CartButton />
      </div>
    </header>
  );
}
