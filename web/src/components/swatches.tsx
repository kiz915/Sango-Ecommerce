"use client";

import { chooseWall } from "@/lib/wall";
import { type Wall, WALLS } from "@/lib/walls";

export function Swatches({ current }: { current: Wall }) {
  return (
    <ul className="flex flex-wrap gap-2.5">
      {WALLS.map((w) => (
        <li key={w.name}>
          <button
            type="button"
            onClick={() => chooseWall(w)}
            aria-label={`${w.name} wall`}
            aria-pressed={w === current}
            title={w.name}
            className="size-11 rounded-full border border-ink/15 transition-[scale] hover:scale-110 aria-pressed:outline-2 aria-pressed:outline-offset-3 aria-pressed:outline-ink"
            style={{ background: w.color }}
          />
        </li>
      ))}
    </ul>
  );
}
