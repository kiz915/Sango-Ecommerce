"use client";

import { useRouter } from "next/navigation";
import { type Filters, shopUrl, SORTS } from "@/lib/plants";

export function SortSelect({ filters }: { filters: Filters }) {
  const router = useRouter();
  return (
    <label className="flex items-center gap-2">
      <span className="text-muted">Sort by</span>
      <select
        className="field w-auto"
        value={filters.sort ?? ""}
        onChange={(e) => router.push(shopUrl({ ...filters, sort: e.target.value }), { scroll: false })}
      >
        {Object.entries(SORTS).map(([key, s]) => (
          <option key={key} value={key}>
            {s.label}
          </option>
        ))}
      </select>
    </label>
  );
}
