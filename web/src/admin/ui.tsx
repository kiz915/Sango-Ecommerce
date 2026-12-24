"use client";

import { createContext, useContext, useId, useState } from "react";
import { ApiError } from "./client";

export function Title({ children, action }: { children: React.ReactNode; action?: React.ReactNode }) {
  return (
    <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
      <h1 className="text-4xl">{children}</h1>
      {action}
    </div>
  );
}

/** Shown until the data is there. */
export function Waiting({ error }: { error?: string }) {
  return error ? (
    <p role="alert" className="text-oxide">
      {error}
    </p>
  ) : (
    <p className="text-muted">Loading</p>
  );
}

export function Notice({ text, bad }: { text: string; bad?: boolean }) {
  return (
    <p role={bad ? "alert" : "status"} className={bad ? "text-oxide" : "text-leaf"}>
      {text}
    </p>
  );
}

const Errors = createContext<Record<string, string>>({});

/** Sends the form's values and shows what the server answers, next to the right field. */
export function Form({
  onSave,
  button = "Save",
  children,
  className = "",
}: {
  onSave: (values: Record<string, string>, form: HTMLFormElement) => Promise<string | void>;
  button?: string;
  children: React.ReactNode;
  className?: string;
}) {
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [message, setMessage] = useState({ text: "", bad: false });
  const [busy, setBusy] = useState(false);
  return (
    <form
      noValidate
      className={`flex flex-col gap-6 ${className}`}
      onChange={() => message.text && setMessage({ text: "", bad: false })}
      onSubmit={async (e) => {
        e.preventDefault();
        const form = e.currentTarget;
        const values = Object.fromEntries([...new FormData(form)].map(([k, v]) => [k, String(v)]));
        setBusy(true);
        setErrors({});
        setMessage({ text: "", bad: false });
        try {
          setMessage({ text: (await onSave(values, form)) ?? "Saved", bad: false });
        } catch (error) {
          const fields = error instanceof ApiError ? error.fields : {};
          setErrors(fields);
          setMessage({ text: (error as Error).message, bad: true });
          ([...form.elements].find((el) => (el as HTMLInputElement).name in fields) as HTMLElement | undefined)?.focus();
        }
        setBusy(false);
      }}
    >
      <Errors value={errors}>{children}</Errors>
      <div className="flex flex-wrap items-center gap-4">
        <button className="btn" disabled={busy}>
          {busy ? "Saving" : button}
        </button>
        {message.text && <Notice {...message} />}
      </div>
    </form>
  );
}

type FieldProps = { label: string; name: string; help?: string; className?: string };

export function Field({ label, name, help, className, ...input }: FieldProps & React.ComponentProps<"input">) {
  return (
    <Labelled {...{ label, name, help, className }}>{(a11y) => <input name={name} className="field" {...a11y} {...input} />}</Labelled>
  );
}

export function TextArea({ label, name, help, className, ...input }: FieldProps & React.ComponentProps<"textarea">) {
  return (
    <Labelled {...{ label, name, help, className }}>{(a11y) => <textarea name={name} rows={5} className="field" {...a11y} {...input} />}</Labelled>
  );
}

export function Select({ label, name, help, className, ...input }: FieldProps & React.ComponentProps<"select">) {
  return <Labelled {...{ label, name, help, className }}>{(a11y) => <select name={name} className="field" {...a11y} {...input} />}</Labelled>;
}

type A11y = { id: string; "aria-invalid": boolean; "aria-describedby": string };

function Labelled({ label, name, help, className, children }: FieldProps & { children: (a11y: A11y) => React.ReactNode }) {
  const id = useId();
  const error = useContext(Errors)[name];
  return (
    <div className={className}>
      <label htmlFor={id} className="mb-1.5 block font-medium">
        {label}
      </label>
      {children({ id, "aria-invalid": Boolean(error), "aria-describedby": `${id}-note` })}
      <p id={`${id}-note`} className={error ? "mt-1 text-oxide" : "mt-1 text-sm text-muted empty:hidden"}>
        {error ?? help}
      </p>
    </div>
  );
}

export function Check({ label, name, help, defaultChecked }: { label: string; name: string; help?: string; defaultChecked?: boolean }) {
  return (
    <label className="flex items-start gap-3">
      <input type="checkbox" name={name} defaultChecked={defaultChecked} className="mt-1 size-5 accent-oxide" />
      <span>
        <span className="font-medium">{label}</span>
        {help && <span className="block text-sm text-muted">{help}</span>}
      </span>
    </label>
  );
}

export function Tag({ children, tone = "plain" }: { children: React.ReactNode; tone?: "plain" | "good" | "bad" }) {
  const colors = { plain: "bg-wall text-ink", good: "bg-leaf text-white", bad: "bg-oxide text-white" };
  return <span className={`inline-block whitespace-nowrap rounded-[3px] px-2 py-0.5 text-sm font-medium ${colors[tone]}`}>{children}</span>;
}

const dateTime = new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Kolkata" });
export const when = (iso: string) => dateTime.format(new Date(iso));

/** "" becomes null, so optional boxes can be left empty. */
export const optional = (v: string | undefined) => (v?.trim() ? v.trim() : null);
export const number = (v: string | undefined) => (v?.trim() ? Number(v) : null);
