"use client";

import { useState } from "react";
import { api, useApi } from "@/admin/client";
import type { Coupon } from "@/admin/types";
import { Check, Field, Form, number, Tag, Title, Waiting } from "@/admin/ui";
import { money } from "@/lib/plants";

const date = new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeZone: "Asia/Kolkata" });
/** The last day in India, as the date box needs it. */
const dayOf = (iso: string) => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date(iso));

export default function CouponsPage() {
  const { data, error, reload } = useApi<Coupon[]>("/coupons");
  const [open, setOpen] = useState<string | null>(null);
  if (!data) return <Waiting error={error} />;

  const form = (c?: Coupon) => (
    <Form
      className="my-5 bg-wall p-5"
      button={c ? "Save" : "Add coupon"}
      onSave={async (v) => {
        await api(c ? `/coupons/${encodeURIComponent(c.code)}` : "/coupons", c ? "PUT" : "POST", {
          code: c?.code ?? v.code.trim(),
          percent: number(v.percent),
          label: v.label,
          minSubtotal: number(v.minSubtotal) ?? 0,
          usageLimit: number(v.usageLimit),
          expiresAt: v.expiresAt ? `${v.expiresAt}T23:59:59+05:30` : null,
          firstTimeOnly: v.firstTimeOnly === "on",
          active: v.active === "on",
        });
        setOpen(null);
        reload();
      }}
    >
      <div className="grid gap-5 sm:grid-cols-2">
        {!c && <Field label="Code" name="code" help="What the customer types, for example PONGAL10" />}
        <Field label="Discount in percent" name="percent" type="number" inputMode="numeric" min={1} max={90} defaultValue={c?.percent} />
        <Field label="Your note" name="label" defaultValue={c?.label} />
        <Field label="Smallest order in rupees" name="minSubtotal" type="number" inputMode="numeric" min={0} defaultValue={c?.minSubtotal ?? 0} />
        <Field label="How many times it can be used (optional)" name="usageLimit" type="number" inputMode="numeric" min={1} defaultValue={c?.usageLimit ?? ""} />
        <Field label="Last day (optional)" name="expiresAt" type="date" defaultValue={c?.expiresAt ? dayOf(c.expiresAt) : ""} />
      </div>
      <Check label="Only for a customer's first order" name="firstTimeOnly" defaultChecked={Boolean(c?.firstTimeOnly)} />
      <Check label="On" name="active" defaultChecked={c?.isActive ?? true} />
    </Form>
  );

  return (
    <>
      <Title
        action={
          <button className="btn" aria-expanded={open === "new"} onClick={() => setOpen(open === "new" ? null : "new")}>
            Add a coupon
          </button>
        }
      >
        Coupons
      </Title>
      {open === "new" && form()}
      <ul className="divide-y divide-line border-y border-line">
        {data.map((c) => (
          <li key={c.id}>
            <button
              className="flex w-full flex-wrap items-center gap-x-5 gap-y-1 py-4 text-left hover:text-oxide"
              aria-expanded={open === c.code}
              onClick={() => setOpen(open === c.code ? null : c.code)}
            >
              <span className="min-w-40 flex-1">
                <span className="block font-semibold">{c.code}</span>
                <span className="block text-muted">
                  {[
                    `${c.percent}% off`,
                    c.minSubtotal ? `orders from ${money(c.minSubtotal)}` : "",
                    c.firstTimeOnly ? "first order only" : "",
                    c.expiresAt ? `until ${date.format(new Date(c.expiresAt))}` : "",
                  ]
                    .filter(Boolean)
                    .join(", ")}
                </span>
              </span>
              <span className="text-muted">
                Used {c.timesUsed ?? 0}
                {c.usageLimit ? ` of ${c.usageLimit}` : ""}
              </span>
              <Tag tone={c.isActive ? "good" : "plain"}>{c.isActive ? "On" : "Off"}</Tag>
            </button>
            {open === c.code && form(c)}
          </li>
        ))}
      </ul>
    </>
  );
}
