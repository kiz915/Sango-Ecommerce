import Link from "next/link";
import { money, plural, shopUrl } from "@/lib/plants";
import type { Product } from "@/lib/types";
import { painted, WALLS } from "@/lib/walls";
import { Standing, Sun } from "./room";

/** One room for each plant type, side by side on the same floor. */
export function Rooms({ products }: { products: Product[] }) {
  const types = [...new Set(products.map((p) => p.category))].sort();
  return (
    <ul className="grid grid-cols-2 lg:auto-cols-fr lg:grid-flow-col lg:grid-cols-none">
      {types.map((category, i) => {
        const all = products.filter((p) => p.category === category);
        const plant = all.filter((p) => p.stock > 0 && p.images[0]?.cutout).sort((a, b) => b.price - a.price)[0];
        const wall = WALLS[[5, 2, 3, 0, 4, 1][i % 6]];
        return (
          <li key={category}>
            <Link
              href={shopUrl({ category })}
              className="room sunlit glint group block h-[22rem] focus-visible:-outline-offset-4 lg:h-[min(76svh,42rem)]"
              style={painted(wall)}
            >
              <Sun />
              <span className="relative z-10 block p-4 lg:p-8">
                <span className="display block text-3xl lg:text-5xl">{category}</span>
                <span className="mt-1 block lg:text-lg">
                  {plural(all.length, "plant")} from {money(Math.min(...all.map((p) => p.price)))}
                </span>
              </span>
              {plant && (
                <Standing
                  photo={plant.images[0].url}
                  sizes="(min-width: 1024px) 18rem, 9rem"
                  className="left-1/2 h-[58%] origin-bottom -translate-x-1/2 transition-[scale] duration-500 group-hover:scale-[1.05] lg:h-[64%]"
                />
              )}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
