"use client";

import { useState } from "react";
import { plural } from "@/lib/plants";
import { download, useApi } from "./client";
import type { Backup } from "./types";
import { Notice, Waiting } from "./ui";

const day = new Intl.DateTimeFormat("en-IN", { dateStyle: "long", timeZone: "UTC" });

/** Only shown when something is wrong. */
export function BackupProblem() {
  const { data } = useApi<Backup>("/backup");
  return data?.problem ? (
    <p role="alert" className="mt-6 border-l-4 border-oxide bg-wall p-4">
      {data.problem}
    </p>
  ) : null;
}

export function Backups() {
  const { data: b, error } = useApi<Backup>("/backup");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState({ text: "", bad: false });

  async function save() {
    setBusy(true);
    setMessage({ text: "", bad: false });
    try {
      await download("/backup", `sango-${new Date().toLocaleDateString("en-CA")}.sql`);
      setMessage({ text: "Downloaded", bad: false });
    } catch (e) {
      setMessage({ text: (e as Error).message, bad: true });
    }
    setBusy(false);
  }

  return (
    <section className="mt-14 border-t border-line pt-10">
      <h2 className="text-2xl">Backups</h2>
      <div className="mt-3 max-w-[65ch]">
        {!b ? (
          <Waiting error={error} />
        ) : b.problem ? (
          <Notice text={b.problem} bad />
        ) : !b.daily ? (
          <p>Daily backups start once the shop runs with Supabase.</p>
        ) : b.last ? (
          <p>
            Last backup: <strong className="font-semibold">{day.format(new Date(b.last))}</strong>. {plural(b.copies, "copy", "copies")} kept, one for each day,
            for up to 30 days.
          </p>
        ) : (
          <p>The first backup is made a few minutes after the server starts.</p>
        )}
        <p className="mt-3 text-muted">
          A backup holds plants, orders, coupons, reviews, messages, pages and settings, but not the photo files. It contains customers&rsquo; names, phone
          numbers and addresses, so keep a downloaded copy private.
        </p>
      </div>
      <div className="mt-5 flex flex-wrap items-center gap-4">
        <button type="button" className="btn btn-quiet" disabled={busy} onClick={save}>
          {busy ? "Preparing" : "Download a backup now"}
        </button>
        {message.text && <Notice {...message} />}
      </div>
    </section>
  );
}
