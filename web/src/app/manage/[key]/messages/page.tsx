"use client";

import { useState } from "react";
import { api, useApi } from "@/admin/client";
import type { Enquiry } from "@/admin/types";
import { Notice, Title, Waiting, when } from "@/admin/ui";

export default function MessagesPage() {
  const { data, error, reload } = useApi<Enquiry[]>("/enquiries");
  const [problem, setProblem] = useState("");
  if (!data) return <Waiting error={error} />;
  const sorted = [...data].sort((a, b) => Number(a.isResolved) - Number(b.isResolved));
  return (
    <>
      <Title>Messages</Title>
      {problem && <Notice bad text={problem} />}
      {data.length === 0 && <p>No messages yet.</p>}
      <ul className="divide-y divide-line">
        {sorted.map((m) => (
          <li key={m.id} className={`py-6 ${m.isResolved ? "text-muted" : ""}`}>
            <p className="flex flex-wrap justify-between gap-x-5">
              <span className="font-semibold">{m.name}</span>
              <span className="text-muted">{when(m.createdAt)}</span>
            </p>
            <p className="mt-2 max-w-[70ch] whitespace-pre-wrap break-words">{m.message}</p>
            <p className="mt-3 flex flex-wrap gap-x-5 gap-y-2">
              <a className="link" href={`mailto:${m.email}`}>
                {m.email}
              </a>
              {m.phone && (
                <a className="link" href={`tel:${m.phone.replace(/[^\d+]/g, "")}`}>
                  {m.phone}
                </a>
              )}
              <button
                className="link"
                onClick={() =>
                  api(`/enquiries/${m.id}?resolved=${!m.isResolved}`, "PUT")
                    .then(reload)
                    .catch((e: Error) => setProblem(e.message))
                }
              >
                {m.isResolved ? "Mark as not answered" : "Mark as answered"}
              </button>
            </p>
          </li>
        ))}
      </ul>
    </>
  );
}
