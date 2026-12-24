"use client";

import { useApi } from "@/admin/client";
import type { Activity } from "@/admin/types";
import { Title, Waiting, when } from "@/admin/ui";

export default function ActivityPage() {
  const { data, error } = useApi<Activity[]>("/activity");
  if (!data) return <Waiting error={error} />;
  return (
    <>
      <Title>History</Title>
      <p className="mb-6">The last 200 changes made in the admin. If you see one you did not make, change your Google password.</p>
      {data.length === 0 && <p>Nothing has been changed yet.</p>}
      <ul className="divide-y divide-line border-y border-line">
        {data.map((a) => (
          <li key={a.id} className="grid gap-x-6 py-3 sm:grid-cols-[11rem_1fr]">
            <span className="text-muted">{when(a.createdAt)}</span>
            <span className="min-w-0 break-words">
              <span className="font-semibold">{a.action}</span>
              {a.detail && `: ${a.detail}`}
              <span className="block text-muted">{a.actor}</span>
            </span>
          </li>
        ))}
      </ul>
    </>
  );
}
