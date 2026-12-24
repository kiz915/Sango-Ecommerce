import Link from "next/link";
import { heightOf, money, plural, sizeLabel, titleOf } from "@/lib/plants";
import type { Product } from "@/lib/types";
import { Standing, Sun } from "./room";

/**
 * The opening of the home page. Scrolling takes the room from morning to night while the plant stays the same.
 * All of it is CSS that follows the scroll position. Without support, or with motion off, it is a still morning room.
 */
export function Daylight({ plant, count, heights }: { plant: Product; count: number; heights: number[] }) {
  return (
    <section className="day">
      <div className="day-stage room">
        <span aria-hidden className="day-noon" />
        <span aria-hidden className="day-night" />
        <Sun />
        <Standing
          photo={plant.images[0].url}
          alt={`Artificial ${titleOf(plant)}, ${sizeLabel(plant.size)}`}
          sizes="(min-width: 1024px) 24rem, 15rem"
          className="left-[62%] h-[56%] -translate-x-1/2 lg:left-[64%] lg:h-[80%]"
          now
        />
        <span aria-hidden className="day-dim" />
        <div className="page relative z-10 h-full">
          <div className="day-morning pt-8 lg:pt-16">
            <h1 className="max-w-[8ch] text-[clamp(3.25rem,8.5vw,7.5rem)] leading-[0.98]">No sunlight needed.</h1>
            <p className="mt-5 max-w-[17rem] text-lg lg:max-w-[22rem]">
              {plural(count, "artificial plant")} for homes and offices, from {Math.min(...heights)} to {Math.max(...heights)} cm.
            </p>
            <Link href="/shop" className="btn mt-6">
              Shop all plants
            </Link>
          </div>
          <p className="day-line day-second">No watering.</p>
          <p className="day-line day-third">Still green tonight.</p>
          <div className="day-offer">
            <p className="text-xl">
              <span className="font-semibold">{titleOf(plant)}</span>, {heightOf(plant)} cm
            </p>
            <p className="text-xl tabular-nums">{money(plant.price)}</p>
            <Link href={`/products/${plant.slug}`} className="btn btn-cream mt-4">
              See this plant
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
