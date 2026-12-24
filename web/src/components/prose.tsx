import Link from "next/link";
import Markdown from "react-markdown";

/** Text written by the owner in the admin. HTML in it is shown as plain text, never run. */
export function Prose({ children }: { children: string }) {
  return (
    <div className="flex max-w-[65ch] flex-col gap-4">
      <Markdown
        components={{
          h1: ({ children }) => <h2 className="mt-6 text-3xl">{children}</h2>,
          h2: ({ children }) => <h2 className="mt-6 text-3xl">{children}</h2>,
          h3: ({ children }) => <h3 className="mt-3 text-xl">{children}</h3>,
          ul: ({ children }) => <ul className="list-disc space-y-1.5 pl-5">{children}</ul>,
          ol: ({ children }) => <ol className="list-decimal space-y-1.5 pl-5">{children}</ol>,
          a: ({ href = "", children }) =>
            href.startsWith("/") ? (
              <Link href={href} className="link">
                {children}
              </Link>
            ) : (
              <a href={href} className="link">
                {children}
              </a>
            ),
        }}
      >
        {children}
      </Markdown>
    </div>
  );
}
