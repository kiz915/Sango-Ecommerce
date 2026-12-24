import { createHash, timingSafeEqual } from "node:crypto";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Gate } from "@/admin/gate";

export const metadata: Metadata = { title: { absolute: "Shop admin" }, robots: { index: false, follow: false } };

// Finished before it is sent, so a wrong address is a real 404 like any other
export const ensureStatic = "navigation";
// Only an example, which is a 404 too. The real page is made on the server's first visit, with the server's settings.
export const generateStaticParams = () => [{ key: "-" }];

/**
 * The address contains a private word (ADMIN_PATH), so nobody finds this page by guessing. That only hides it:
 * what protects the shop is the login, which the Java server checks on every request.
 * (A proxy.ts file would do this too, but then Next.js cuts every upload at 10 MB.)
 */
export default async function AdminLayout({ children, params }: LayoutProps<"/manage/[key]">) {
  const { key } = await params;
  const secret = process.env.ADMIN_PATH ?? "";
  if (secret.length < 8 || !timingSafeEqual(hash(key), hash(secret))) notFound();
  const url = process.env.SUPABASE_URL;
  const anonKey = process.env.SUPABASE_ANON_KEY;
  if (!url || !anonKey) return <p className="p-8">Set SUPABASE_URL and SUPABASE_ANON_KEY for this service to sign in.</p>;
  return (
    <Gate url={url} anonKey={anonKey}>
      {children}
    </Gate>
  );
}

const hash = (s: string) => createHash("sha256").update(s).digest();
