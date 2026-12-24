"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { type Errors, Field, FormError, indianMobile, send } from "@/components/form";

export function FindOrder() {
  const router = useRouter();
  const [errors, setErrors] = useState<Errors>({});
  const [busy, setBusy] = useState(false);
  return (
    <form
      noValidate
      className="flex flex-col gap-5"
      onSubmit={async (e) => {
        e.preventDefault();
        const form = new FormData(e.currentTarget);
        setBusy(true);
        const { data, errors } = await send<{ id: string }>("/api/orders/find", {
          orderId: String(form.get("orderId")).trim(),
          phone: indianMobile(String(form.get("phone"))),
        });
        setErrors(errors);
        if (data) router.push(`/order/${data.id}`);
        else setBusy(false);
      }}
    >
      <Field label="Order number" name="orderId" autoCapitalize="characters" autoComplete="off" placeholder="SANGO-12345678" errors={errors} />
      <Field label="Mobile number used for the order" name="phone" type="tel" autoComplete="tel" errors={errors} />
      <FormError errors={errors} />
      <button className="btn self-start" disabled={busy}>
        Find order
      </button>
    </form>
  );
}
