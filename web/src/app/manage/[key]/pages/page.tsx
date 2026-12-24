"use client";

import { useState } from "react";
import { publish, useApi } from "@/admin/client";
import type { SitePage } from "@/admin/types";
import { Field, Form, TextArea, Title, Waiting } from "@/admin/ui";
import { Prose } from "@/components/prose";

export default function PagesPage() {
  const { data, error, setData } = useApi<SitePage[]>("/pages");
  const [slug, setSlug] = useState("");
  if (!data) return <Waiting error={error} />;
  const page = data.find((p) => p.slug === slug) ?? data[0];
  if (!page) return <p>There are no pages. Run the newest database file first.</p>;
  return (
    <>
      <Title>Pages</Title>
      <ul className="scroll-x mb-8 flex gap-1">
        {data.map((p) => (
          <li key={p.slug}>
            <button
              onClick={() => setSlug(p.slug)}
              aria-pressed={p === page}
              className="whitespace-nowrap rounded-[3px] px-3 py-2 hover:text-oxide aria-pressed:bg-wall aria-pressed:font-semibold"
            >
              {p.title}
            </button>
          </li>
        ))}
      </ul>
      <Editor
        key={page.slug}
        page={page}
        onSaved={(saved) => setData(data.map((p) => (p.slug === saved.slug ? saved : p)))}
      />
    </>
  );
}

function Editor({ page, onSaved }: { page: SitePage; onSaved: (p: SitePage) => void }) {
  const [body, setBody] = useState(page.body);
  return (
    <div className="grid gap-10 lg:grid-cols-2">
      <Form onSave={async (v) => onSaved(await publish<SitePage>(`/pages/${page.slug}`, "PUT", v))}>
        <Field label="Title" name="title" defaultValue={page.title} />
        <TextArea
          label="Text"
          name="body"
          rows={22}
          value={body}
          onChange={(e) => setBody(e.target.value)}
          help="Start a line with ## for a heading or - for a list. **Two stars** make bold text. [Words](/shop) make a link."
        />
      </Form>
      <section aria-label="Preview" className="border-line lg:border-l lg:pl-10">
        <p className="mb-4 text-muted">How it will look</p>
        <Prose>{body}</Prose>
      </section>
    </div>
  );
}
