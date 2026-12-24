import Link from "next/link";

export default function NotFound() {
  return (
    <div className="page flex min-h-[50dvh] flex-col items-start gap-5 pt-16">
      <h1 className="text-5xl">This page is not here</h1>
      <p className="text-lg">The plant may have been removed, or the link is wrong.</p>
      <Link href="/shop" className="btn">
        Browse plants
      </Link>
    </div>
  );
}
