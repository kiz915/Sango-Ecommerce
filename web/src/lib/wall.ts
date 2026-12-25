"use client";

import { useSyncExternalStore } from "react";
import { type Wall, WALLS } from "./walls";

const KEY = "sf-wall";
const listeners = new Set<() => void>();

function subscribe(fn: () => void) {
  listeners.add(fn);
  return () => void listeners.delete(fn);
}

export function chooseWall(wall: Wall) {
  localStorage.setItem(KEY, wall.name);
  listeners.forEach((fn) => fn());
}

/** The customer's own wall colour, remembered from page to page. */
export function useWall(before: Wall): Wall {
  const name = useSyncExternalStore(
    subscribe,
    () => localStorage.getItem(KEY),
    () => null,
  );
  return WALLS.find((w) => w.name === name) ?? before;
}
