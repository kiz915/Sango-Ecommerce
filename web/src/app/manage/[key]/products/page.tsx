"use client";

import Link from "next/link";
import { useState } from "react";
import { publish, useApi, useBase } from "@/admin/client";
import type { AdminProduct } from "@/admin/types";
import { Notice, Tag, Title, Waiting } from "@/admin/ui";
import { money, plural, sizeLabel, titleOf } from "@/lib/plants";

const SHOW = {
  all: ["All", () => true],
  low: ["3 or fewer left", (p: AdminProduct) => p.stock <= 3],
  photo: ["No photo", (p: AdminProduct) => p.images.length === 0],
  text: ["No description", (p: AdminProduct) => !p.description],
  hidden: ["Hidden", (p: AdminProduct) => !p.active],
} as const;

export default function ProductsPage() {
  const { data, error, reload } = useApi<AdminProduct[]>("/products");
  const base = useBase();
  const [show, setShow] = useState<keyof typeof SHOW>("all");
  const [q, setQ] = useState("");
  const [chosen, setChosen] = useState<ReadonlySet<string>>(new Set());
  const [percent, setPercent] = useState("");
  const [message, setMessage] = useState({ text: "", bad: false });
  if (!data) return <Waiting error={error} />;

  const words = q.toLowerCase().split(/\s+/).filter(Boolean);
  const found = data
    .filter(SHOW[show][1])
    .filter((p) => words.every((w) => `${titleOf(p)} ${p.category} ${p.size}`.toLowerCase().includes(w)));
  // Only what is on screen can be changed, never something ticked earlier and then filtered away
  const ids = found.filter((p) => chosen.has(p.id)).map((p) => p.id);

  async function bulk(change: { active?: boolean; pricePercent?: number }, question?: string) {
    if (question && !window.confirm(question)) return;
    try {
      await publish("/products/bulk", "POST", { ids, ...change });
      setMessage({ text: `Changed ${plural(ids.length, "plant")}`, bad: false });
      setChosen(new Set());
      setPercent("");
      reload();
    } catch (e) {
      setMessage({ text: (e as Error).message, bad: true });
    }
  }
  const change = Number(percent);

  return (
    <>
      <Title
        action={
          <div className="flex flex-wrap gap-3">
            <Link href={`${base}/products/upload`} className="btn btn-quiet">
              Upload many photos
            </Link>
            <Link href={`${base}/products/new`} className="btn">
              Add a plant
            </Link>
          </div>
        }
      >
        Plants
      </Title>
      <div className="flex flex-col gap-3 sm:flex-row">
        <input type="search" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search plants" placeholder="Search" className="field" />
        <select value={show} onChange={(e) => setShow(e.target.value as keyof typeof SHOW)} aria-label="Show" className="field sm:max-w-56">
          {Object.entries(SHOW).map(([key, [label]]) => (
            <option key={key} value={key}>
              {label}
            </option>
          ))}
        </select>
      </div>

      <div className="sticky top-0 z-10 mt-4 flex min-h-16 flex-wrap items-center gap-x-5 gap-y-2 border-b border-line bg-paper py-2">
        <label className="flex items-center gap-3">
          <input
            type="checkbox"
            className="size-5 accent-oxide"
            checked={found.length > 0 && ids.length === found.length}
            onChange={(e) => setChosen(new Set(e.target.checked ? found.map((p) => p.id) : []))}
          />
          {ids.length > 0 ? `${ids.length} chosen` : plural(found.length, "plant")}
        </label>
        {ids.length > 0 && (
          <>
            <button className="link" onClick={() => bulk({ active: true })}>
              Show in shop
            </button>
            <button className="link" onClick={() => bulk({ active: false })}>
              Hide
            </button>
            <form
              className="flex items-center gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                if (change) bulk({ pricePercent: change }, `${change > 0 ? "Raise" : "Lower"} the price of ${plural(ids.length, "plant")} by ${Math.abs(change)}%?`);
              }}
            >
              <label htmlFor="percent">Change prices by</label>
              <input id="percent" value={percent} onChange={(e) => setPercent(e.target.value)} type="number" min={-90} max={200} className="field h-10 min-h-0 w-20" />
              %
              <button className="link" disabled={!change}>
                Apply
              </button>
            </form>
          </>
        )}
        {message.text && <Notice {...message} />}
      </div>

      <ul className="divide-y divide-line">
        {found.map((p) => (
          <li key={p.id} className="flex items-center gap-4 py-3">
            <input
              type="checkbox"
              aria-label={`Choose ${titleOf(p)}, ${sizeLabel(p.size)}`}
              className="size-5 shrink-0 accent-oxide"
              checked={chosen.has(p.id)}
              onChange={(e) => {
                const next = new Set(chosen);
                if (e.target.checked) next.add(p.id);
                else next.delete(p.id);
                setChosen(next);
              }}
            />
            <Link href={`${base}/products/${p.id}`} className="flex min-w-0 flex-1 items-center gap-4 hover:text-oxide">
              <Thumb photo={p.images.find((i) => i.kind === "IMAGE")?.url} />
              <span className="min-w-0 flex-1">
                <span className="block font-semibold">
                  {titleOf(p)}, {sizeLabel(p.size)}
                </span>
                <span className="block text-muted">
                  {p.stock === 0 ? "Sold out" : `${p.stock} in stock`}, {plural(p.images.length, "photo")}
                </span>
              </span>
              {!p.active && <Tag>Hidden</Tag>}
              <span className="font-semibold tabular-nums">{money(p.price)}</span>
            </Link>
          </li>
        ))}
      </ul>
      {found.length === 0 && <p className="py-6">No plants match.</p>}
    </>
  );
}

function Thumb({ photo }: { photo?: string }) {
  return (
    <span className="size-14 shrink-0 overflow-hidden rounded-[3px] bg-wall">
      {/* eslint-disable-next-line @next/next/no-img-element -- small admin preview */}
      {photo && <img src={photo} alt="" loading="lazy" className="size-full object-contain" />}
    </span>
  );
}
