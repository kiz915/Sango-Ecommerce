"use client";

import Link from "next/link";
import { useState } from "react";
import { publish, useApi, useBase } from "@/admin/client";
import { FILE_TYPES, upload } from "@/admin/photos";
import type { AdminProduct } from "@/admin/types";
import { Notice, Title, Waiting } from "@/admin/ui";
import { plural, sizeLabel, titleOf } from "@/lib/plants";
import type { Photo } from "@/lib/types";

type Match = { product: AdminProduct; files: File[] };

/** "olive-tree-180cm__2.webp" is photo 2 of the plant whose page is /products/olive-tree-180cm. */
function match(files: File[], products: AdminProduct[]) {
  const bySlug = new Map(products.map((p) => [p.slug, p]));
  const found = new Map<string, { file: File; order: number }[]>();
  const unknown: string[] = [];
  for (const file of files) {
    const [, slug, order] = /^(.+?)(?:__(\d+))?\.\w+$/.exec(file.name) ?? [];
    if (slug && bySlug.has(slug)) found.set(slug, [...(found.get(slug) ?? []), { file, order: Number(order ?? 1) }]);
    else unknown.push(file.name);
  }
  const matches: Match[] = [...found].map(([slug, list]) => ({
    product: bySlug.get(slug)!,
    files: list.sort((a, b) => a.order - b.order).map((l) => l.file),
  }));
  return { matches, unknown };
}

export default function UploadPage() {
  const { data, error, reload } = useApi<AdminProduct[]>("/products");
  const base = useBase();
  const [files, setFiles] = useState<File[]>([]);
  const [done, setDone] = useState<ReadonlySet<string>>(new Set());
  const [failed, setFailed] = useState<Record<string, string>>({});
  const [running, setRunning] = useState(false);
  if (!data) return <Waiting error={error} />;
  const { matches, unknown } = match(files, data);
  const left = matches.filter((m) => !done.has(m.product.slug));

  async function start() {
    setRunning(true);
    setFailed({});
    for (const { product: p, files } of left) {
      try {
        const images: Photo[] = [];
        for (const file of files) images.push(await upload(file));
        await publish(`/products/${p.id}`, "PUT", { ...p, stockBefore: p.stock, images });
        setDone((now) => new Set(now).add(p.slug));
      } catch (e) {
        setFailed((now) => ({ ...now, [p.slug]: (e as Error).message }));
      }
    }
    setRunning(false);
    reload();
  }

  return (
    <>
      <Link href={`${base}/products`} className="link text-muted">
        All plants
      </Link>
      <div className="mt-3">
        <Title>Upload many photos</Title>
      </div>
      <p className="max-w-[65ch]">
        Name each file after the last part of the plant&rsquo;s web address, then two underscores and the photo number. For example,{" "}
        <span className="font-semibold">olive-tree-180cm__1.webp</span> and <span className="font-semibold">olive-tree-180cm__2.webp</span>. The new
        photos replace the ones the plant has now.
      </p>
      <label className="btn mt-6 has-focus-visible:outline-2 has-focus-visible:outline-oxide">
        Choose files
        <input
          type="file"
          multiple
          accept={FILE_TYPES}
          disabled={running}
          className="sr-only"
          onChange={(e) => {
            setFiles([...(e.target.files ?? [])]);
            setDone(new Set());
            setFailed({});
          }}
        />
      </label>
      {files.length > 0 && (
        <div className="mt-8 flex flex-col items-start gap-5">
          <p role="status" className="text-lg">
            {left.length === 0 && matches.length > 0
              ? `Finished. ${plural(done.size, "plant has", "plants have")} new photos.`
              : `Files found for ${plural(matches.length, "plant")}. ${done.size} finished.`}
          </p>
          {unknown.length > 0 && <Notice bad text={`No plant has this name: ${unknown.join(", ")}`} />}
          {left.length > 0 && (
            <button className="btn" onClick={start} disabled={running}>
              {running ? "Uploading. Keep this page open" : `Upload and replace photos for ${plural(left.length, "plant")}`}
            </button>
          )}
          <ul className="w-full divide-y divide-line border-y border-line">
            {matches.map(({ product: p, files }) => (
              <li key={p.id} className="flex flex-wrap justify-between gap-x-4 py-2.5">
                <span>
                  {titleOf(p)}, {sizeLabel(p.size)}
                </span>
                <span className={failed[p.slug] ? "text-oxide" : done.has(p.slug) ? "text-leaf" : "text-muted"}>
                  {failed[p.slug] ?? (done.has(p.slug) ? "Done" : plural(files.length, "file"))}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </>
  );
}
