"use client";

import { publish, useApi } from "@/admin/client";
import type { Review } from "@/admin/types";
import { Form, Select, Tag, TextArea, Title, Waiting, when } from "@/admin/ui";
import { sizeLabel } from "@/lib/plants";

const LABEL = { PENDING: "Waiting", PUBLISHED: "Shown", HIDDEN: "Hidden" };

export default function ReviewsPage() {
  const { data, error, reload } = useApi<Review[]>("/reviews");
  if (!data) return <Waiting error={error} />;
  const sorted = [...data].sort((a, b) => Number(b.status === "PENDING") - Number(a.status === "PENDING"));
  return (
    <>
      <Title>Reviews</Title>
      <p className="mb-6 max-w-[65ch]">
        Only customers with a delivered order can write a review. Show honest criticism too: hiding reviews because they are negative
        misleads buyers, and Indian rules on online reviews do not allow it. Hide only spam, abuse or private details.
      </p>
      {data.length === 0 && <p>No reviews yet.</p>}
      <ul className="divide-y divide-line">
        {sorted.map((r) => (
          <li key={r.id} className="grid gap-6 py-8 md:grid-cols-2">
            <div>
              <p className="flex items-center gap-3">
                <span className="text-xl font-semibold">{r.rating} of 5</span>
                <Tag tone={r.status === "PUBLISHED" ? "good" : r.status === "PENDING" ? "bad" : "plain"}>{LABEL[r.status]}</Tag>
              </p>
              <p className="mt-1 text-muted">
                {sizeLabel(r.product)}. {r.name}, order {r.orderId}, {when(r.createdAt)}
              </p>
              <p className="mt-3 whitespace-pre-wrap break-words">{r.body || "No text, only stars."}</p>
            </div>
            <Form
              key={r.status}
              onSave={async (v) => {
                await publish(`/reviews/${r.id}`, "PUT", { status: v.status, reply: v.reply });
                reload();
              }}
            >
              <Select label="In the shop" name="status" defaultValue={r.status === "PENDING" ? "PUBLISHED" : r.status}>
                <option value="PUBLISHED">Show</option>
                <option value="HIDDEN">Hide</option>
              </Select>
              <TextArea label="Your reply (optional)" name="reply" rows={3} defaultValue={r.reply ?? ""} maxLength={1000} />
            </Form>
          </li>
        ))}
      </ul>
    </>
  );
}
