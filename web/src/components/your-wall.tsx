"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { heightOf, money, sizeLabel, titleOf } from "@/lib/plants";
import type { Product } from "@/lib/types";
import { useWall } from "@/lib/wall";
import { painted, TERRACOTTA } from "@/lib/walls";
import sofa from "../../public/sofa.webp";
import { Standing, Sun } from "./room";
import { Swatches } from "./swatches";

const SOFA_CM = 85;
/** How much of the picture's height the sofa fills. The rest is its shadow and a little air. */
const SOFA_SHARE = 0.909;

/** Try a plant against your own wall colour, beside a sofa drawn to the same scale. */
export function YourWall({ plants }: { plants: Product[] }) {
  const wall = useWall(TERRACOTTA);
  const [plant, setPlant] = useState(plants[plants.length - 1]);
  const tall = (cm: number) => `calc(var(--stage) * ${(cm / 290).toFixed(4)})`;
  return (
    <section aria-labelledby="your-wall">
      <div
        className="room sunlit h-(--stage) [--floor:20%] [--stage:clamp(30rem,70svh,50rem)] lg:[--stage:clamp(28rem,100svh-var(--header)-11.5rem,54rem)]"
        style={painted(wall)}
      >
        <Sun />
        <div className="page relative z-10 pt-10 lg:pt-16">
          <h2 id="your-wall" className="max-w-[8ch] text-[clamp(2.75rem,7vw,6rem)] leading-none">
            See it on your wall.
          </h2>
        </div>
        <Image
          src={sofa}
          alt=""
          sizes="(min-width: 1024px) 45rem, 30rem"
          className="absolute bottom-[6.5%] left-[-13rem] w-auto max-w-none sm:left-[-1%]"
          style={{ height: tall(SOFA_CM / SOFA_SHARE) }}
        />
        <Standing
          key={plant.slug}
          photo={plant.images[0].url}
          alt={`${titleOf(plant)}, ${sizeLabel(plant.size)}, beside a sofa`}
          sizes="(min-width: 1024px) 22rem, 14rem"
          className="placed left-[74%] -translate-x-1/2 lg:left-[64%]"
          style={{ height: tall(heightOf(plant)!) }}
        />
      </div>
      <div className="page grid gap-x-14 gap-y-8 py-8 lg:grid-cols-[auto_1fr_auto] lg:items-start">
        <div>
          <h3 className="mb-3 text-lg">Your wall</h3>
          <Swatches current={wall} />
        </div>
        <div className="min-w-0">
          <h3 className="mb-3 text-lg">Your plant</h3>
          <ul className="scroll-x -mx-1 flex gap-2 p-1">
            {plants.map((p) => (
              <li key={p.slug}>
                <button
                  type="button"
                  onClick={() => setPlant(p)}
                  aria-label={`${titleOf(p)}, ${sizeLabel(p.size)}`}
                  aria-pressed={p === plant}
                  className="relative block h-20 w-15 rounded-[3px] bg-wall aria-pressed:outline-2 aria-pressed:outline-oxide"
                >
                  <Image src={p.images[0].url} alt="" fill sizes="4rem" className="object-contain p-1.5" />
                </button>
              </li>
            ))}
          </ul>
        </div>
        <div className="lg:text-right">
          <p role="status" className="text-lg">
            <span className="font-semibold">{titleOf(plant)}</span>, {sizeLabel(plant.size)}, {money(plant.price)}
          </p>
          <p className="text-muted">Drawn to scale beside a sofa {SOFA_CM} cm high.</p>
          <Link href={`/products/${plant.slug}`} className="btn mt-3">
            See this plant
          </Link>
        </div>
      </div>
    </section>
  );
}
