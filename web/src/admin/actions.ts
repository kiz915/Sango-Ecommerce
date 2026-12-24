"use server";

import { updateTag } from "next/cache";
import { SHOP_TAG } from "@/lib/api";

/** Anyone could call this address, so it first asks the Java server whether the token belongs to the owner. */
export async function refreshShop(token: string) {
  const res = await fetch(`${process.env.API_URL}/api/admin/me`, {
    headers: { Authorization: `Bearer ${String(token)}` },
    cache: "no-store",
    signal: AbortSignal.timeout(10_000),
  });
  if (res.ok) updateTag(SHOP_TAG);
}
