"use client";

import { Star, X } from "lucide-react";
import { useId, useRef, useState } from "react";
import { type Errors, FormError, send } from "@/components/form";

export function ReviewForm({ orderId, slug, name, done }: { orderId: string; slug: string; name: string; done: boolean }) {
  const [sent, setSent] = useState(done);
  const [rating, setRating] = useState(0);
  const [errors, setErrors] = useState<Errors>({});
  const [busy, setBusy] = useState(false);
  const box = useRef<HTMLDialogElement>(null);
  const id = useId();

  if (sent) return <p className="mt-1 text-leaf">Thank you for your review</p>;
  return (
    <>
      <button className="link mt-1" onClick={() => box.current?.showModal()}>
        Write a review
      </button>
      <dialog ref={box} aria-labelledby={`${id}-title`} className="m-auto w-[min(32rem,calc(100vw-2rem))] rounded-[3px] bg-paper p-6 text-left sm:p-8">
        <div className="flex items-start justify-between gap-4">
          <h2 id={`${id}-title`} className="text-2xl">
            How is your {name}?
          </h2>
          <button onClick={() => box.current?.close()} aria-label="Close" className="-mr-2 -mt-2 grid size-11 shrink-0 place-items-center">
            <X aria-hidden />
          </button>
        </div>
        <form
          className="mt-5 flex flex-col gap-5"
          onSubmit={async (e) => {
            e.preventDefault();
            if (rating === 0) return setErrors({ form: "Choose 1 to 5 stars." });
            const body = String(new FormData(e.currentTarget).get("body"));
            setBusy(true);
            const result = await send(`/api/orders/${orderId}/reviews`, { slug, rating, body });
            setBusy(false);
            setErrors(result.errors);
            if (result.data) {
              box.current?.close();
              setSent(true);
            }
          }}
        >
          <fieldset>
            <legend className="mb-1 font-medium">Stars</legend>
            <div className="flex">
              {[1, 2, 3, 4, 5].map((n) => (
                <label key={n} className="grid size-11 cursor-pointer place-items-center text-oxide has-focus-visible:outline-2">
                  <input type="radio" name="rating" value={n} checked={rating === n} onChange={() => setRating(n)} className="sr-only" />
                  <span className="sr-only">{n} of 5</span>
                  <Star aria-hidden className={`size-8 ${n <= rating ? "fill-current" : ""}`} />
                </label>
              ))}
            </div>
          </fieldset>
          <div>
            <label htmlFor={`${id}-body`} className="mb-1.5 block font-medium">
              Your review (optional)
            </label>
            <textarea id={`${id}-body`} name="body" rows={4} maxLength={2000} className="field" />
          </div>
          <p className="text-muted">We show your first name with your review after we have checked it.</p>
          <FormError errors={errors.body ? { form: errors.body } : errors} />
          <button className="btn self-start" disabled={busy}>
            {busy ? "Sending" : "Send review"}
          </button>
        </form>
      </dialog>
    </>
  );
}
