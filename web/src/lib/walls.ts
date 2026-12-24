/** Common paint colours in homes. ink: whether dark text is readable on it. */
export const WALLS = [
  { name: "Mist", color: "#c9d5d3", ink: true },
  { name: "Lime white", color: "#ebe7dc", ink: true },
  { name: "Mustard", color: "#d0a045", ink: true },
  { name: "Terracotta", color: "#9c4c2c", ink: false },
  { name: "Sage", color: "#55664c", ink: false },
  { name: "Indigo", color: "#2d3f63", ink: false },
] as const;

export type Wall = (typeof WALLS)[number];
export const MIST = WALLS[0];
export const TERRACOTTA = WALLS[3];

/** Colours a room. On dark walls the window light is fainter, so white text stays readable on it. */
export const painted = (wall: Wall) =>
  ({ "--wall": wall.color, "--glow": wall.ink ? 0.7 : 0.14, color: wall.ink ? undefined : "#ffffff" }) as React.CSSProperties;
