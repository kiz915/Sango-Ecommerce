"use client";

import { Play, X } from "lucide-react";
import Image from "next/image";
import { useRef, useState, ViewTransition } from "react";
import type { Photo } from "@/lib/types";
import { useWall } from "@/lib/wall";
import { MIST, painted } from "@/lib/walls";
import { Sun } from "./room";
import { Swatches } from "./swatches";

const SIZES = "(min-width: 1024px) 45rem, 100vw";
// The pot stands 2.5rem up, on the floor. Its shadow turns around that point.
const STANDS = "origin-[50%_calc(100%-2.5rem)] object-contain object-bottom px-6 pb-10 pt-8";

export function Gallery({ photos, name, slug }: { photos: Photo[]; name: string; slug: string }) {
  const [index, setIndex] = useState(0);
  const zoom = useRef<HTMLDialogElement>(null);
  const wall = useWall(MIST);
  const photo = photos[index];
  if (!photo) {
    return <p className="grid h-[clamp(24rem,68svh,44rem)] w-full place-items-center rounded-[3px] bg-wall text-muted">Photo coming soon</p>;
  }
  const alt = (i: number) => `${photos[i].alt ?? name}, photo ${i + 1} of ${photos.length}`;

  return (
    <div className="flex min-w-0 flex-col gap-3 self-start lg:sticky lg:top-[calc(var(--header)+1rem)]">
      {photo.kind === "VIDEO" ? (
        <video
          key={photo.url}
          src={photo.url}
          controls
          muted
          autoPlay
          playsInline
          aria-label={alt(index)}
          className="h-[clamp(24rem,68svh,44rem)] w-full rounded-[3px] bg-ink object-contain"
        />
      ) : (
        <button
          onClick={() => zoom.current?.showModal()}
          aria-label="Enlarge photo"
          className={`relative h-[clamp(24rem,68svh,44rem)] w-full cursor-zoom-in overflow-hidden rounded-[3px] ${photo.cutout ? "room sunlit" : "bg-wall"}`}
          style={photo.cutout ? painted(wall) : undefined}
        >
          {photo.cutout && <Sun />}
          <span className={photo.cutout ? "standing inset-x-0 bottom-0 h-full" : undefined}>
            {photo.cutout && <Image src={photo.url} alt="" fill loading="eager" sizes={SIZES} className={`cast ${STANDS}`} />}
            <ViewTransition name={`plant-${slug}`} share="morph" default="none">
              <Image
                key={photo.url}
                src={photo.url}
                alt={alt(index)}
                fill
                loading="eager"
                fetchPriority="high"
                sizes={SIZES}
                className={photo.cutout ? STANDS : "object-contain"}
              />
            </ViewTransition>
          </span>
        </button>
      )}
      {photo.cutout && (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 py-1">
          <h2 className="plain text-base">Your wall</h2>
          <Swatches current={wall} />
        </div>
      )}
      {photos.length > 1 && (
        <ul className="scroll-x flex gap-3 p-1">
          {photos.map((ph, i) => (
            <li key={ph.url}>
              <button
                onClick={() => setIndex(i)}
                aria-label={`Show ${ph.kind === "VIDEO" ? "video" : "photo"} ${i + 1}`}
                aria-pressed={i === index}
                className="relative block h-24 w-20 overflow-hidden rounded-[3px] bg-wall aria-pressed:outline-2 aria-pressed:outline-oxide"
              >
                {ph.kind === "VIDEO" ? (
                  <span className="grid size-full place-items-center bg-ink text-white">
                    <Play aria-hidden />
                  </span>
                ) : (
                  <Image src={ph.url} alt="" fill sizes="5rem" className={ph.cutout ? "object-contain p-1.5" : "object-cover"} />
                )}
              </button>
            </li>
          ))}
        </ul>
      )}
      <dialog ref={zoom} aria-label={`${name}, large photo`} className="m-0 h-dvh max-h-none w-screen max-w-none bg-wall">
        <div className="h-full overflow-auto">
          {/* eslint-disable-next-line @next/next/no-img-element -- the full-size original, loaded only when opened */}
          <img src={photo.url} alt={alt(index)} loading="lazy" className="mx-auto h-[160dvh] w-auto max-w-none" />
        </div>
        <button
          onClick={() => zoom.current?.close()}
          aria-label="Close photo"
          className="fixed right-5 top-4 grid size-12 place-items-center rounded-full bg-ink text-white"
        >
          <X aria-hidden />
        </button>
      </dialog>
    </div>
  );
}
