import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { Gate } from "@/admin/gate";

export const metadata: Metadata = { title: { absolute: "Shop admin" }, robots: { index: false, follow: false } };

/** src/proxy.ts lets only the right address through to here. */
export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <Suspense>
      <Login>{children}</Login>
    </Suspense>
  );
}

async function Login({ children }: { children: React.ReactNode }) {
  await connection(); // read the settings when the page is opened, not when the site is built
  const url = process.env.SUPABASE_URL;
  const anonKey = process.env.SUPABASE_ANON_KEY;
  if (!url || !anonKey) return <p className="p-8">Set SUPABASE_URL and SUPABASE_ANON_KEY for this service to sign in.</p>;
  return (
    <Gate url={url} anonKey={anonKey}>
      {children}
    </Gate>
  );
}
