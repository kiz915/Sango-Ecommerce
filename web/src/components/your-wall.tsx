"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { heightOf, money, sizeLabel, titleOf } from "@/lib/plants";
import type { Product } from "@/lib/types";
import { useWall } from "@/lib/wall";
import { painted, TERRACOTTA } from "@/lib/walls";
import { Standing, Sun } from "./room";
import { Swatches } from "./swatches";

const SOFA_CM = 85;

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
        <Sofa height={tall(SOFA_CM)} />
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

function Sofa({ height }: { height: string }) {
  return (
    <svg viewBox="0 0 210 92" aria-hidden className="absolute bottom-[8%] left-[-9rem] w-auto max-w-none sm:left-[4%]" style={{ height }}>
      <defs>
        <linearGradient id="linen" x1="0" y1="0" x2="0" y2="1">
          <stop stopColor="#f3ece0" />
          <stop offset="1" stopColor="#d9cebb" />
        </linearGradient>
        <linearGradient id="seat" x1="0" y1="0" x2="0" y2="1">
          <stop stopColor="#fbf6ec" />
          <stop offset="1" stopColor="#e2d8c6" />
        </linearGradient>
        <radialGradient id="under">
          <stop stopColor="#000" stopOpacity="0.4" />
          <stop offset="1" stopColor="#000" stopOpacity="0" />
        </radialGradient>
      </defs>
      <ellipse cx="105" cy="86" rx="104" ry="6" fill="url(#under)" />
      <path d="M26 74v11M184 74v11M34 74v9M176 74v9" stroke="#4a3626" strokeWidth="3.4" strokeLinecap="round" />
      <path d="M20 58V16Q20 5 31 5h71q3 0 3 3v50zM190 58V16q0-11-11-11h-71q-3 0-3 3v50z" fill="url(#linen)" />
      <path d="M105 9v46" stroke="#b9ab94" strokeWidth="0.8" />
      <rect x="26" y="41" width="78.5" height="20" rx="6" fill="url(#seat)" />
      <rect x="105.5" y="41" width="78.5" height="20" rx="6" fill="url(#seat)" />
      <path d="M22 58h166v15q0 4-4 4H26q-4 0-4-4z" fill="#d3c7b2" />
      <path
        d="M4 38q0-9 10-9t12 9v36q0 4-4 4H8q-4 0-4-4zM206 38q0-9-10-9t-12 9v36q0 4 4 4h14q4 0 4-4z"
        fill="url(#linen)"
        stroke="#c4b79f"
        strokeWidth="0.6"
      />
      <path d="M35 21q15-4 30 0 3 13 0 26-15 3-30 0-3-13 0-26z" fill="#2b6140" transform="rotate(-7 50 34)" />
      <path d="M152 24q13-3 26 0 3 11 0 22-13 3-26 0-3-11 0-22z" fill="#e4c98d" transform="rotate(8 165 35)" />
    </svg>
  );
}
