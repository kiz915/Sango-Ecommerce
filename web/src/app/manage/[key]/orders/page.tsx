"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { useApi, useBase } from "@/admin/client";
import { OrderTags } from "@/admin/order-tags";
import type { AdminOrder } from "@/admin/types";
import { Title, Waiting, when } from "@/admin/ui";
import { money, plural } from "@/lib/plants";

const TABS = [
  ["", "All"],
  ["Order Placed", "To pack"],
  ["Packed", "Packed"],
  ["Shipped", "Sent"],
  ["Delivered", "Delivered"],
  ["Pending Payment", "Not paid"],
  ["Cancelled", "Cancelled"],
];

export default function OrdersPage() {
  return (
    <Suspense>
      <Orders />
    </Suspense>
  );
}

function Orders() {
  const params = useSearchParams();
  const router = useRouter();
  const base = useBase();
  const status = params.get("status") ?? "";
  const q = params.get("q") ?? "";
  const page = Number(params.get("page") ?? 0) || 0;
  const { data, error } = useApi<{ items: AdminOrder[]; total: number; pages: number }>(
    `/orders?${new URLSearchParams({ status, q, page: String(page) })}`,
  );
  const url = (next: Record<string, string>) => `${base}/orders?${new URLSearchParams({ status, q, ...next })}`;

  return (
    <>
      <Title>Orders</Title>
      <form
        role="search"
        className="flex gap-3"
        onSubmit={(e) => {
          e.preventDefault();
          router.push(url({ q: String(new FormData(e.currentTarget).get("q")) }));
        }}
      >
        <input key={q} name="q" type="search" defaultValue={q} aria-label="Search orders" placeholder="Order number, name, phone or email" className="field" />
        <button className="btn btn-quiet">Search</button>
      </form>
      <ul className="scroll-x mt-5 flex gap-1">
        {TABS.map(([key, label]) => (
          <li key={key}>
            <Link
              href={url({ status: key })}
              aria-current={status === key ? "page" : undefined}
              className="block whitespace-nowrap rounded-[3px] px-3 py-2 hover:text-oxide aria-[current=page]:bg-wall aria-[current=page]:font-semibold"
            >
              {label}
            </Link>
          </li>
        ))}
      </ul>
      <div className="mt-4">
        {!data ? (
          <Waiting error={error} />
        ) : data.items.length === 0 ? (
          <p className="py-6">No orders here.</p>
        ) : (
          <>
            <ul className="divide-y divide-line border-y border-line">
              {data.items.map((o) => (
                <li key={o.id}>
                  <Link href={`${base}/orders/${o.id}`} className="flex flex-wrap items-center gap-x-6 gap-y-1 py-4 hover:text-oxide">
                    <span className="min-w-48 flex-1">
                      <span className="block font-semibold">{o.customerName}</span>
                      <span className="block text-muted">
                        {o.orderId}, {o.city}
                      </span>
                    </span>
                    <span className="text-muted">{when(o.createdAt)}</span>
                    <OrderTags order={o} />
                    <span className="ml-auto w-24 text-right font-semibold tabular-nums">{money(o.netTotal)}</span>
                  </Link>
                </li>
              ))}
            </ul>
            <div className="mt-5 flex items-center justify-between gap-4">
              <p className="text-muted">{plural(data.total, "order")}</p>
              <div className="flex gap-3">
                {page > 0 && (
                  <Link className="btn btn-quiet" href={url({ page: String(page - 1) })}>
                    Newer
                  </Link>
                )}
                {page + 1 < data.pages && (
                  <Link className="btn btn-quiet" href={url({ page: String(page + 1) })}>
                    Older
                  </Link>
                )}
              </div>
            </div>
          </>
        )}
      </div>
    </>
  );
}
