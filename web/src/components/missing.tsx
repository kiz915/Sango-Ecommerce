import Link from "next/link";
import { PageHead } from "./room";

export function Missing() {
  return (
    <PageHead title="This page is not here">
      <p>The plant may have been removed, or the link is wrong.</p>
      <Link href="/shop" className="btn mt-6">
        Browse plants
      </Link>
    </PageHead>
  );
}
