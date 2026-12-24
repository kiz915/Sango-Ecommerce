import type { MetadataRoute } from "next";

// The private admin address must never be written here: this file is public
export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", allow: "/", disallow: ["/api/", "/checkout", "/order/"] },
    sitemap: `${process.env.SITE_URL}/sitemap.xml`,
  };
}
