"use client";

import Link from "next/link";
import { useState } from "react";
import { BackupProblem } from "@/admin/backups";
import { useApi, useBase } from "@/admin/client";
import type { Dashboard } from "@/admin/types";
import { Title, Waiting } from "@/admin/ui";
import { money, plural, sizeLabel } from "@/lib/plants";

const day = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", timeZone: "UTC" });

export default function Today() {
  const { data: d, error } = useApi<Dashboard>("/dashboard");
  const base = useBase();
  if (!d) return <Waiting error={error} />;
  const todo = [
    [d.paymentProblems, "payment to check", "payments to check", "/orders?status="],
    [d.toPack, "order to pack", "orders to pack", "/orders?status=Order Placed"],
    [d.packed, "order to send", "orders to send", "/orders?status=Packed"],
    [d.newMessages, "message to answer", "messages to answer", "/messages"],
    [d.newReviews, "review to approve", "reviews to approve", "/reviews"],
  ].filter(([n]) => Number(n) > 0) as [number, string, string, string][];

  return (
    <>
      <Title>Today</Title>
      {todo.length === 0 ? (
        <p className="text-lg">Nothing is waiting for you.</p>
      ) : (
        <ul className="divide-y divide-line border-y border-line text-lg">
          {todo.map(([n, one, many, to]) => (
            <li key={one}>
              <Link href={base + to} className="flex justify-between gap-4 py-4 hover:text-oxide">
                <span>
                  <span className="font-semibold tabular-nums">{n}</span> {n === 1 ? one : many}
                </span>
                <span aria-hidden>→</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
      {!d.emailReady && (
        <p className="mt-6 bg-wall p-4">
          Emails are off, so customers and you get no order emails. Set RESEND_API_KEY and MAIL_FROM on the server to turn them on.
        </p>
      )}
      <BackupProblem />
      <Sales days={d.days} />
      <div className="mt-14 grid gap-12 md:grid-cols-2">
        <section>
          <h2 className="text-2xl">Selling best</h2>
          {d.bestSellers.length === 0 ? (
            <p className="mt-3 text-muted">No sales in the last 30 days.</p>
          ) : (
            <ol className="mt-3 divide-y divide-line">
              {d.bestSellers.map((s) => (
                <li key={s.name + s.size} className="flex justify-between gap-4 py-2.5">
                  <span>
                    {s.name}, {sizeLabel(s.size)}
                  </span>
                  <span className="tabular-nums">{s.qty} sold</span>
                </li>
              ))}
            </ol>
          )}
        </section>
        <section>
          <h2 className="text-2xl">Running out</h2>
          {d.lowStock.length === 0 ? (
            <p className="mt-3 text-muted">Every plant has more than 3 in stock.</p>
          ) : (
            <ul className="mt-3 divide-y divide-line">
              {d.lowStock.map((p) => (
                <li key={p.id}>
                  <Link href={`${base}/products/${p.id}`} className="flex justify-between gap-4 py-2.5 hover:text-oxide">
                    <span>
                      {p.name}, {sizeLabel(p.size)}
                    </span>
                    <span className="tabular-nums">{p.stock === 0 ? "Sold out" : `${p.stock} left`}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </>
  );
}

function Sales({ days }: { days: Dashboard["days"] }) {
  const [shown, setShown] = useState<number | null>(null);
  const top = Math.max(1, ...days.map((d) => d.sales));
  const total = days.reduce((n, d) => n + d.sales, 0);
  const count = days.reduce((n, d) => n + d.orders, 0);
  const d = shown === null ? null : days[shown];
  return (
    <section className="mt-14">
      <h2 className="text-2xl">Sales, last 30 days</h2>
      <p className="mt-2 text-lg tabular-nums">
        {d ? `${day.format(new Date(d.date))}: ` : ""}
        <span className="font-semibold">{money(d ? d.sales : total)}</span> from {plural(d ? d.orders : count, "order")}
      </p>
      <div className="mt-4 flex h-40 items-end border-b border-ink" onPointerLeave={() => setShown(null)}>
        {days.map((x, i) => (
          <button
            key={x.date}
            aria-label={`${day.format(new Date(x.date))}: ${money(x.sales)}, ${plural(x.orders, "order")}`}
            onPointerEnter={() => setShown(i)}
            onFocus={() => setShown(i)}
            onBlur={() => setShown(null)}
            className="group flex h-full flex-1 items-end px-px"
          >
            <span className="block w-full rounded-t-[2px] bg-leaf group-hover:bg-oxide" style={{ height: `${(x.sales / top) * 100}%` }} />
          </button>
        ))}
      </div>
      <p className="mt-1 flex justify-between text-sm text-muted">
        <span>{day.format(new Date(days[0].date))}</span>
        <span>Today</span>
      </p>
    </section>
  );
}
