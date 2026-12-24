"use client";

import { Minus, Plus } from "lucide-react";

export function Qty({ value, max, min = 1, name, onChange }: {
  value: number;
  max: number;
  min?: number;
  name: string;
  onChange: (n: number) => void;
}) {
  const button = "grid size-11 place-items-center disabled:text-line";
  return (
    <div role="group" aria-label={`Quantity of ${name}`} className="inline-flex items-center rounded-[3px] border border-line">
      <button type="button" className={button} disabled={value <= min} onClick={() => onChange(value - 1)} aria-label="One less">
        <Minus size={16} aria-hidden />
      </button>
      <output className="min-w-6 text-center font-medium tabular-nums">{value}</output>
      <button type="button" className={button} disabled={value >= max} onClick={() => onChange(value + 1)} aria-label="One more">
        <Plus size={16} aria-hidden />
      </button>
    </div>
  );
}
