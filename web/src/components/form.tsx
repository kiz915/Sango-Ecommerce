import type { ComponentProps } from "react";

export type Errors = Record<string, string>;

export const invalid = (name: string, errors: Errors) =>
  errors[name] ? { "aria-invalid": true, "aria-describedby": `${name}-error` } : {};

export function FieldError({ name, errors }: { name: string; errors: Errors }) {
  return errors[name] ? (
    <p id={`${name}-error`} className="mt-1.5 text-oxide">
      {errors[name]}
    </p>
  ) : null;
}

export function Field({ label, name, errors, className, ...input }: { label: string; name: string; errors: Errors } & ComponentProps<"input">) {
  return (
    <div className={className}>
      <label htmlFor={name} className="mb-1.5 block font-medium">
        {label}
      </label>
      <input id={name} name={name} className="field" {...invalid(name, errors)} {...input} />
      <FieldError name={name} errors={errors} />
    </div>
  );
}

export function FormError({ errors }: { errors: Errors }) {
  return errors.form ? (
    <p role="alert" className="border-l-4 border-oxide bg-wall p-4">
      {errors.form}
    </p>
  ) : null;
}

/** Sends a form to the shop. Problems come back as text to show beside each field, or under "form". */
export async function send<T>(path: string, body: object): Promise<{ data?: T; errors: Errors }> {
  try {
    const res = await fetch(path, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    const data = await res.json().catch(() => ({}));
    if (res.ok) return { data, errors: {} };
    return { errors: data.errors ?? { form: data.error ?? "Something went wrong. Try again." } };
  } catch {
    return { errors: { form: "We could not reach the shop. Check your connection and try again." } };
  }
}

export const indianMobile = (v: string) => v.replace(/\D/g, "").replace(/^(?:91|0)(?=\d{10}$)/, "");
