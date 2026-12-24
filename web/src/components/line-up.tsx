"use client";

import { MoveRight } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useRef, useState, ViewTransition } from "react";
import { heightOf, money, plural, shopUrl, sizeLabel, titleOf } from "@/lib/plants";
import type { Product } from "@/lib/types";

const RULER = [50, 100, 150, 200];
const STEP = 5;

/**
 * Plants standing on one floor, all drawn to the same scale. Phones start at the tallest, wide screens end with it.
 * The slider sets the height of the customer's space: plants that do not fit fade out.
 */
export function LineUp({ plants, heights }: { plants: Product[]; heights: number[] }) {
  const min = Math.ceil(Math.min(...heights) / STEP) * STEP;
  const max = Math.ceil(Math.max(...heights) / STEP) * STEP;
  const [space, setSpace] = useState(max);
  // The wall is a little higher than the tallest plant
  const drawn = (cm: number) => `calc(var(--wall) * ${(cm / (max * 1.04)).toFixed(4)})`;
  const fitting = heights.filter((h) => h <= space).length;
  const row = useRef<HTMLDivElement>(null);

  function changeSpace(cm: number) {
    setSpace(cm);
    // On phones the row is wider than the screen: bring the tallest plant that fits into view
    const first = row.current?.querySelectorAll("li")[plants.findIndex((p) => heightOf(p)! <= cm)];
    if (first)
      row.current?.scrollTo({
        left: first.offsetLeft - 16,
        behavior: "smooth",
      });
  }

  return (
    <div>
      <div className="relative [--wall:clamp(16rem,42svh,24rem)] lg:[--wall:clamp(19rem,54svh,36rem)]">
        <div aria-hidden className="pointer-events-none absolute inset-x-0 bottom-24 h-(--wall)">
          {RULER.filter((cm) => cm <= max).map((cm) => (
            <div key={cm} className="absolute inset-x-0 border-t border-wall-deep" style={{ bottom: drawn(cm) }}>
              <span className="absolute right-4 top-1 text-sm tabular-nums text-muted max-lg:hidden">{cm} cm</span>
            </div>
          ))}
          <div
            className={`absolute inset-x-0 top-auto h-0.5 bg-oxide transition-opacity ${space < max ? "" : "opacity-0"}`}
            style={{ bottom: drawn(space) }}
          />
        </div>
        <div aria-hidden className="absolute inset-x-0 bottom-0 h-28 bg-wood" />
        <div ref={row} className="scroll-x relative">
          <ul className="mx-auto flex w-max min-w-full max-w-page justify-between gap-2 px-4 lg:flex-row-reverse lg:gap-0 lg:px-10">
            {plants.map((p, i) => (
              <li key={p.slug} className={`transition-opacity duration-300 ${heightOf(p)! > space ? "opacity-20" : ""}`}>
                <Link href={`/products/${p.slug}`} className="group flex flex-col items-center -outline-offset-4">
                  <span className="flex h-(--wall) items-end">
                    <ViewTransition name={`plant-${p.slug}`} share="morph" default="none">
                      <Image
                        src={p.images[0].url}
                        alt=""
                        width={500}
                        height={900}
                        sizes="(min-width: 1024px) 16rem, 10rem"
                        loading={i < 3 ? "eager" : "lazy"}
                        fetchPriority={i < 3 ? "high" : "auto"}
                        className="grow-in w-auto max-w-none origin-bottom transition-[scale] duration-300 group-hover:scale-[1.03]"
                        style={{
                          height: drawn(heightOf(p)!),
                          animationDelay: `${i * 70}ms`,
                        }}
                      />
                    </ViewTransition>
                  </span>
                  <span className="flex h-24 w-32 flex-col pt-3 text-center text-sm leading-tight text-white">
                    <span className="font-semibold group-hover:underline">{titleOf(p)}</span>
                    <span>
                      {sizeLabel(p.size)}, {money(p.price)}
                    </span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </div>

      <div className="bg-wood text-white">
        <div className="page grid items-center gap-x-8 gap-y-2 pb-5 sm:grid-cols-[auto_1fr_auto]">
          <label htmlFor="space" className="text-lg">
            Height of your space: <strong className="inline-block w-16 font-semibold tabular-nums">{space} cm</strong>
          </label>
          <input
            id="space"
            type="range"
            min={min}
            max={max}
            step={STEP}
            value={space}
            aria-valuetext={`${space} cm, ${plural(fitting, "plant")} fit`}
            onChange={(e) => changeSpace(Number(e.target.value))}
            className="h-11 w-full cursor-pointer accent-white focus-visible:outline-white"
          />
          <Link
            href={shopUrl({
              max: space < max ? String(space) : undefined,
              sort: space < max ? "tallest" : undefined,
            })}
            className="group inline-flex min-h-11 items-center gap-2 font-semibold tabular-nums underline-offset-4 hover:underline focus-visible:outline-white sm:w-52 sm:justify-end"
          >
            {space < max ? `See ${plural(fitting, "plant")} that fit` : `See all ${plural(fitting, "plant")}`}
            <MoveRight size={18} aria-hidden className="transition-[translate] group-hover:translate-x-1" />
          </Link>
        </div>
      </div>
    </div>
  );
}
