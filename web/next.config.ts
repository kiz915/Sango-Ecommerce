import type { NextConfig } from "next";

const apiUrl = process.env.API_URL;
if (!apiUrl) throw new Error("API_URL is not set. See .env.example.");
const api = new URL(apiUrl);
if (!process.env.SITE_URL) throw new Error("SITE_URL is not set. See .env.example.");
// Only when both servers run on one computer: photos then come straight from the API
const localPhotos = api.hostname === "localhost";
const imageHosts = [process.env.IMAGE_HOSTS ?? "", process.env.SUPABASE_URL ? new URL(process.env.SUPABASE_URL).hostname : ""]
  .join(",")
  .split(",").map((h) => h.trim()).filter(Boolean);

// Next.js needs inline scripts on pages that are made in advance. Everything else is limited to this site,
// the photo storage, Supabase and Razorpay's payment window, so a planted script could not send data anywhere else.
const files = [...imageHosts.map((h) => `https://${h}`), ...(localPhotos ? [api.origin] : [])].join(" ");
const contentSecurityPolicy = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline' https://checkout.razorpay.com${process.env.NODE_ENV === "development" ? " 'unsafe-eval'" : ""}`,
  "style-src 'self' 'unsafe-inline'",
  `img-src 'self' data: blob: ${files}`,
  `media-src 'self' blob: ${files}`,
  `connect-src 'self' https://lumberjack.razorpay.com ${process.env.SUPABASE_URL ?? ""}`,
  "frame-src https://api.razorpay.com https://checkout.razorpay.com",
  "font-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join("; ");

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  poweredByHeader: false,
  turbopack: {
    // The old site one folder up has its own packages and settings
    root: import.meta.dirname,
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  images: {
    // AVIF is a little smaller but takes seconds to make, and the first visitor waits for it
    formats: ["image/webp"],
    remotePatterns: [
      new URL("/uploads/**", api),
      ...imageHosts.map((hostname) => ({ protocol: "https" as const, hostname })),
    ],
    dangerouslyAllowLocalIP: localPhotos,
  },
  /** Addresses of the old site that Google and customers may still have. */
  async redirects() {
    return [
      ["/products", "/shop"],
      ["/search", "/shop"],
      ["/collections", "/shop"],
      ["/collections/foliage", "/shop?category=Foliage"],
      ["/collections/palms", "/shop?category=Palms"],
      ["/collections/trees", "/shop?category=Trees"],
      ["/collections/flowering", "/shop?category=Flowering"],
      ["/collections/:rest*", "/shop"],
      ["/plants/:rest*", "/shop"],
      ["/cart", "/checkout"],
      ["/shipping", "/delivery"],
      ["/refund-policy", "/returns"],
      ["/account", "/track"],
      ["/order-success", "/track"],
    ].map(([source, destination]) => ({ source, destination, permanent: true }));
  },
  async rewrites() {
    return [
      { source: "/api/:path*", destination: `${api.origin}/api/:path*` },
      { source: "/uploads/:path*", destination: `${api.origin}/uploads/:path*` }, // local photos, used only without Supabase Storage
    ];
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "Content-Security-Policy", value: contentSecurityPolicy },
          { key: "Strict-Transport-Security", value: "max-age=31536000" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
        ],
      },
      { source: "/manage/:path*", headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow" }, { key: "Referrer-Policy", value: "no-referrer" }] },
      { source: "/order/:path*", headers: [{ key: "X-Robots-Tag", value: "noindex" }] },
    ];
  },
};

export default nextConfig;
