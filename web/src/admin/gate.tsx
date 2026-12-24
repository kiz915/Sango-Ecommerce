"use client";

import type { SupabaseClient } from "@supabase/supabase-js";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { api, ApiError, connect, useBase } from "./client";

type Step =
  | { at: "loading" }
  | { at: "signed-out" }
  | { at: "setup"; factorId: string; qr: string; secret: string }
  | { at: "code"; factorId: string }
  | { at: "denied" }
  | { at: "problem"; message: string }
  | { at: "ready"; email: string };

const LINKS = [
  ["", "Today"],
  ["/orders", "Orders"],
  ["/products", "Plants"],
  ["/coupons", "Coupons"],
  ["/reviews", "Reviews"],
  ["/messages", "Messages"],
  ["/pages", "Pages"],
  ["/settings", "Settings"],
  ["/activity", "History"],
];

async function nextStep(auth: SupabaseClient["auth"]): Promise<Step> {
  const { data } = await auth.getSession();
  if (!data.session) return { at: "signed-out" };
  const level = await auth.mfa.getAuthenticatorAssuranceLevel();
  if (level.error) throw level.error;
  if (level.data.currentLevel !== "aal2") {
    const factors = await auth.mfa.listFactors();
    if (factors.error) throw factors.error;
    const ready = factors.data.totp[0];
    if (ready) return { at: "code", factorId: ready.id };
    // Left over from a setup that was not finished
    for (const f of factors.data.all) await auth.mfa.unenroll({ factorId: f.id });
    const made = await auth.mfa.enroll({ factorType: "totp", friendlyName: "Shop admin" });
    if (made.error) throw made.error;
    return { at: "setup", factorId: made.data.id, qr: svgUrl(made.data.totp.qr_code), secret: made.data.totp.secret };
  }
  try {
    const me = await api<{ email: string }>("/me");
    return { at: "ready", email: me.email };
  } catch (e) {
    if (e instanceof ApiError && e.status === 403) return { at: "denied" };
    throw e;
  }
}

/** The square arrives as plain SVG text after "data:...,", and characters such as # must be escaped for the browser to draw it. */
const svgUrl = (qr: string) => `data:image/svg+xml,${encodeURIComponent(qr.slice(qr.indexOf("<svg")))}`;

export function Gate({ url, anonKey, children }: { url: string; anonKey: string; children: React.ReactNode }) {
  const [step, setStep] = useState<Step>({ at: "loading" });
  const base = useBase();
  const path = usePathname();

  const check = useCallback(() => {
    nextStep(connect(url, anonKey).auth)
      .then(setStep)
      .catch((e: Error) => setStep({ at: "problem", message: e.message }));
  }, [url, anonKey]);
  useEffect(check, [check]);

  const signOut = async () => {
    await connect(url, anonKey).auth.signOut();
    setStep({ at: "signed-out" });
  };

  if (step.at === "ready") {
    return (
      <div className="flex min-h-dvh flex-col lg:flex-row">
        <header className="bg-wall lg:sticky lg:top-0 lg:h-dvh lg:w-56 lg:shrink-0 print:hidden">
          <nav aria-label="Admin" className="lg:py-6">
            <ul className="scroll-x flex px-2 lg:flex-col lg:px-3">
              {LINKS.map(([to, label]) => {
                const here = to === "" ? path === base : path.startsWith(base + to);
                return (
                  <li key={to}>
                    <Link
                      href={base + to}
                      aria-current={here ? "page" : undefined}
                      className="block whitespace-nowrap rounded-[3px] px-3 py-3 font-medium hover:text-oxide aria-[current=page]:bg-paper aria-[current=page]:text-oxide lg:py-2"
                    >
                      {label}
                    </Link>
                  </li>
                );
              })}
              <li>
                <Link href="/" className="block whitespace-nowrap px-3 py-3 text-muted hover:text-oxide lg:mt-6 lg:py-2">
                  Open the shop
                </Link>
              </li>
              <li>
                <button onClick={signOut} className="block whitespace-nowrap px-3 py-3 text-muted hover:text-oxide lg:py-2">
                  Sign out
                </button>
              </li>
            </ul>
          </nav>
        </header>
        <main className="min-w-0 flex-1 px-4 pb-24 pt-8 sm:px-8 lg:px-12">
          <div className="mx-auto max-w-5xl">{children}</div>
        </main>
      </div>
    );
  }

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col items-start justify-center gap-5 p-6">
      {step.at === "loading" && <p className="text-muted">Opening the admin</p>}
      {step.at === "signed-out" && (
        <>
          <h1 className="text-4xl">Shop admin</h1>
          <p>Sign in with the Google account that owns this shop.</p>
          <button
            className="btn"
            onClick={() =>
              connect(url, anonKey).auth.signInWithOAuth({
                provider: "google",
                options: { redirectTo: window.location.origin + base, queryParams: { prompt: "select_account" } },
              })
            }
          >
            Sign in with Google
          </button>
        </>
      )}
      {step.at === "setup" && (
        <>
          <h1 className="text-4xl">Add a second lock</h1>
          <p>
            Open an authenticator app on your phone, such as Google Authenticator, and scan this square. From now on you also need
            the app&rsquo;s 6-digit code to get in. Keep the phone safe: without it you cannot sign in.
          </p>
          {/* eslint-disable-next-line @next/next/no-img-element -- drawn by the login service */}
          <img src={step.qr} alt="Square code to scan with your authenticator app" className="size-52 border border-line bg-white p-2" />
          <p className="text-muted">
            Cannot scan? Type this key into the app: <span className="break-all font-semibold text-ink">{step.secret}</span>
          </p>
          <Code auth={connect(url, anonKey).auth} factorId={step.factorId} done={check} />
        </>
      )}
      {step.at === "code" && (
        <>
          <h1 className="text-4xl">Enter your code</h1>
          <p>Open your authenticator app and type the 6-digit code.</p>
          <Code auth={connect(url, anonKey).auth} factorId={step.factorId} done={check} />
        </>
      )}
      {step.at === "denied" && (
        <>
          <h1 className="text-4xl">Wrong account</h1>
          <p>This Google account cannot open the admin. Sign in with the shop owner&rsquo;s account.</p>
        </>
      )}
      {step.at === "problem" && (
        <>
          <h1 className="text-4xl">The admin did not open</h1>
          <p role="alert">{step.message}</p>
          <button className="btn" onClick={check}>
            Try again
          </button>
        </>
      )}
      {!["loading", "signed-out"].includes(step.at) && (
        <button className="link text-muted" onClick={signOut}>
          Use another account
        </button>
      )}
    </main>
  );
}

function Code({ auth, factorId, done }: { auth: SupabaseClient["auth"]; factorId: string; done: () => void }) {
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  return (
    <form
      className="flex w-full flex-col gap-3"
      onSubmit={async (e) => {
        e.preventDefault();
        const code = String(new FormData(e.currentTarget).get("code")).replace(/\s/g, "");
        setBusy(true);
        const result = await auth.mfa.challengeAndVerify({ factorId, code });
        setBusy(false);
        if (result.error) setError("That code did not work. Codes change every 30 seconds, so try the newest one.");
        else done();
      }}
    >
      <label htmlFor="code" className="font-medium">
        6-digit code
      </label>
      <input
        id="code"
        name="code"
        inputMode="numeric"
        autoComplete="one-time-code"
        required
        autoFocus
        aria-invalid={error !== ""}
        aria-describedby="code-error"
        className="field text-2xl tracking-widest"
      />
      <p id="code-error" role="alert" className="text-oxide">
        {error}
      </p>
      <button className="btn" disabled={busy}>
        Continue
      </button>
    </form>
  );
}
