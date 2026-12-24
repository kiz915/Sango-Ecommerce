"use client";

export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <div className="page flex min-h-[50dvh] flex-col items-start gap-5 pt-16">
      <h1 className="text-5xl">The shop did not load</h1>
      <p className="text-lg">This is a problem on our side. Try again in a minute.</p>
      <button onClick={reset} className="btn">
        Try again
      </button>
    </div>
  );
}
