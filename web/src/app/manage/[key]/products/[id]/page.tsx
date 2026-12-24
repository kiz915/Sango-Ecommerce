"use client";

import { ArrowLeft, ArrowRight, X } from "lucide-react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useState } from "react";
import { publish, useApi, useBase } from "@/admin/client";
import { FILE_TYPES, upload } from "@/admin/photos";
import type { AdminProduct } from "@/admin/types";
import { Check, Field, Form, Notice, number, TextArea, Waiting } from "@/admin/ui";
import { sizeLabel, titleOf } from "@/lib/plants";
import type { Photo } from "@/lib/types";

export default function ProductPage() {
  const { id } = useParams<{ id: string }>();
  const { data, error } = useApi<AdminProduct[]>("/products");
  if (!data) return <Waiting error={error} />;
  const product = data.find((p) => p.id === id);
  if (id !== "new" && !product) return <p>This plant does not exist.</p>;
  return <Editor key={id} product={product} categories={[...new Set(data.map((p) => p.category))].sort()} />;
}

function Editor({ product, categories }: { product?: AdminProduct; categories: string[] }) {
  const [p, setSaved] = useState(product);
  const [photos, setPhotos] = useState<Photo[]>(product?.images ?? []);
  const [working, setWorking] = useState(0);
  const [problem, setProblem] = useState("");
  const base = useBase();
  const router = useRouter();

  async function add(files: File[]) {
    setProblem("");
    setWorking((n) => n + files.length);
    for (const file of files) {
      try {
        const photo = await upload(file);
        setPhotos((now) => [...now, photo]);
      } catch (e) {
        setProblem(`${file.name}: ${(e as Error).message}`);
      }
      setWorking((n) => n - 1);
    }
  }
  const change = (i: number, next: Partial<Photo>) => setPhotos(photos.map((ph, k) => (k === i ? { ...ph, ...next } : ph)));
  const move = (from: number, to: number) => {
    const next = [...photos];
    next.splice(to, 0, ...next.splice(from, 1));
    setPhotos(next);
  };

  return (
    <>
      <Link href={`${base}/products`} className="link text-muted">
        All plants
      </Link>
      <div className="mb-8 mt-3 flex flex-wrap items-baseline justify-between gap-4">
        <h1 className="text-4xl">{p ? `${titleOf(p)}, ${sizeLabel(p.size)}` : "Add a plant"}</h1>
        {p?.active && (
          <Link href={`/products/${p.slug}`} className="link">
            See it in the shop
          </Link>
        )}
      </div>

      <section className="mb-10">
        <h2 className="text-2xl">Photos and videos</h2>
        <p className="mb-4 mt-1 max-w-[65ch] text-muted">
          The first photo is the one shown in the shop. A photo with a see-through background is used as a cut-out, standing on the
          floor. Press Save below when you are done.
        </p>
        <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
          {photos.map((photo, i) => (
            <li
              key={photo.url}
              draggable
              onDragStart={(e) => e.dataTransfer.setData("text/x-photo", String(i))}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                const from = e.dataTransfer.getData("text/x-photo");
                if (from !== "") {
                  e.preventDefault();
                  e.stopPropagation();
                  move(Number(from), i);
                }
              }}
              className="flex flex-col gap-2"
            >
              <div className="relative aspect-square overflow-hidden rounded-[3px] bg-wall">
                {photo.kind === "VIDEO" ? (
                  <video src={photo.url} muted playsInline controls preload="metadata" className="size-full object-contain" />
                ) : (
                  // eslint-disable-next-line @next/next/no-img-element -- admin preview of a file that was just uploaded
                  <img src={photo.url} alt={photo.alt ?? `Photo ${i + 1}`} className="size-full object-contain" />
                )}
                {i === 0 && <span className="absolute left-2 top-2 rounded-[3px] bg-ink px-2 py-0.5 text-sm text-white">First</span>}
              </div>
              <div className="flex justify-between">
                <IconButton label={`Move photo ${i + 1} earlier`} disabled={i === 0} onClick={() => move(i, i - 1)}>
                  <ArrowLeft size={18} />
                </IconButton>
                <IconButton label={`Move photo ${i + 1} later`} disabled={i === photos.length - 1} onClick={() => move(i, i + 1)}>
                  <ArrowRight size={18} />
                </IconButton>
                <IconButton label={`Remove photo ${i + 1}`} onClick={() => setPhotos(photos.filter((_, k) => k !== i))}>
                  <X size={18} />
                </IconButton>
              </div>
              <input
                value={photo.alt ?? ""}
                onChange={(e) => change(i, { alt: e.target.value })}
                maxLength={200}
                aria-label={`What photo ${i + 1} shows`}
                placeholder="What it shows"
                className="field h-10 min-h-0"
              />
              {photo.kind === "IMAGE" && (
                <label className="flex items-center gap-2">
                  <input type="checkbox" checked={photo.cutout} onChange={(e) => change(i, { cutout: e.target.checked })} className="size-5 accent-oxide" />
                  Cut-out
                </label>
              )}
            </li>
          ))}
          <li>
            <label
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                if (e.dataTransfer.files.length === 0) return;
                e.preventDefault();
                add([...e.dataTransfer.files]);
              }}
              className="grid aspect-square cursor-pointer place-items-center rounded-[3px] border border-dashed border-muted p-4 text-center hover:border-oxide hover:text-oxide has-focus-visible:outline-2 has-focus-visible:outline-oxide"
            >
              {working > 0 ? `Uploading, ${working} left` : "Add photos or videos"}
              <input
                type="file"
                multiple
                accept={FILE_TYPES}
                className="sr-only"
                onChange={(e) => {
                  add([...(e.target.files ?? [])]);
                  e.target.value = "";
                }}
              />
            </label>
          </li>
        </ul>
        {problem && (
          <div className="mt-3">
            <Notice text={problem} bad />
          </div>
        )}
      </section>

      <Form
        onSave={async (v) => {
          if (working > 0) throw new Error("Wait until the photos have finished uploading.");
          const saved = await publish<AdminProduct>(p ? `/products/${p.id}` : "/products", p ? "PUT" : "POST", {
            name: v.name,
            variant: v.variant,
            category: v.category,
            size: v.size,
            potIncluded: v.potIncluded === "on",
            price: number(v.price),
            comparePrice: number(v.comparePrice),
            description: v.description,
            stock: number(v.stock),
            stockBefore: p?.stock,
            active: v.active === "on",
            images: photos,
          });
          if (!p) return void router.replace(`${base}/products/${saved.id}`);
          setSaved(saved);
          setPhotos(saved.images);
        }}
      >
        <div className="grid gap-5 sm:grid-cols-2">
          <Field label="Name" name="name" defaultValue={p?.name} help="Sizes of the same plant need the same name" />
          <Field label="Kind (optional)" name="variant" defaultValue={p?.variant ?? ""} help="For example: White, or With Fruit" />
          <Field label="Type" name="category" list="categories" defaultValue={p?.category} />
          <datalist id="categories">
            {categories.map((c) => (
              <option key={c} value={c} />
            ))}
          </datalist>
          <Field label="Height" name="size" defaultValue={p?.size} placeholder="120cm" pattern=".*\\d\\s*(cm|m).*" />
          <Field label="Price in rupees" name="price" type="number" inputMode="numeric" min={1} defaultValue={p?.price} />
          <Field
            label="Old price (optional)"
            name="comparePrice"
            type="number"
            inputMode="numeric"
            defaultValue={p?.comparePrice ?? ""}
            help="Shown crossed out. Only use a price you really charged before."
          />
          <Field key={`stock-${p?.stock}`} label="In stock" name="stock" type="number" inputMode="numeric" min={0} defaultValue={p?.stock ?? 0} />
        </div>
        <TextArea label="Description" name="description" defaultValue={p?.description ?? ""} maxLength={4000} />
        <Check label="Pot included" name="potIncluded" defaultChecked={p?.potIncluded ?? true} />
        <Check label="Show in the shop" name="active" defaultChecked={p?.active ?? true} />
      </Form>
    </>
  );
}

function IconButton({ label, children, ...rest }: { label: string } & React.ComponentProps<"button">) {
  return (
    <button aria-label={label} className="grid size-11 place-items-center rounded-[3px] hover:bg-wall disabled:opacity-30" {...rest}>
      {children}
    </button>
  );
}
