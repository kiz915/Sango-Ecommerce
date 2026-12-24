"use client";

import { useState } from "react";
import { type Errors, Field, FieldError, FormError, invalid, send } from "@/components/form";

export function ContactForm() {
  const [errors, setErrors] = useState<Errors>({});
  const [state, setState] = useState<"open" | "sending" | "sent">("open");
  if (state === "sent") {
    return (
      <p role="status" className="self-start bg-wall p-8 text-xl">
        Thank you. We have your message and will answer by email or phone.
      </p>
    );
  }
  return (
    <form
      noValidate
      className="flex flex-col gap-5"
      onSubmit={async (e) => {
        e.preventDefault();
        setState("sending");
        const result = await send("/api/contact", Object.fromEntries(new FormData(e.currentTarget)));
        setErrors(result.errors);
        setState(result.data ? "sent" : "open");
      }}
    >
      <Field label="Name" name="name" autoComplete="name" maxLength={120} errors={errors} />
      <Field label="Email" name="email" type="email" autoComplete="email" maxLength={200} errors={errors} />
      <Field label="Phone (optional)" name="phone" type="tel" autoComplete="tel" maxLength={30} errors={errors} />
      <div>
        <label htmlFor="message" className="mb-1.5 block font-medium">
          Message
        </label>
        <textarea id="message" name="message" rows={6} maxLength={4000} className="field" {...invalid("message", errors)} />
        <FieldError name="message" errors={errors} />
      </div>
      <FormError errors={errors} />
      <button className="btn self-start" disabled={state === "sending"}>
        {state === "sending" ? "Sending" : "Send message"}
      </button>
    </form>
  );
}
