import type { Metadata } from "next";
import { Anek_Latin } from "next/font/google";
import { CartDrawer } from "@/components/cart-drawer";
import { Footer } from "@/components/footer";
import { Header } from "@/components/header";
import { getShop } from "@/lib/api";
import "./globals.css";

const anek = Anek_Latin({ variable: "--font-anek", subsets: ["latin"], axes: ["wdth"] });

export async function generateMetadata(): Promise<Metadata> {
  const shop = await getShop();
  return {
    metadataBase: new URL(process.env.SITE_URL ?? "http://localhost:3001"),
    title: { default: `Artificial plants and trees | ${shop.name}`, template: `%s | ${shop.name}` },
    description: `Artificial plants and trees for homes and offices, delivered across India by ${shop.name}.`,
  };
}

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en-IN" className={`${anek.variable} antialiased`}>
      <body className="flex min-h-dvh flex-col">
        <a href="#main" className="btn sr-only focus:not-sr-only focus:fixed focus:z-50 focus:m-3">
          Skip to content
        </a>
        <Header />
        <main id="main" className="flex-1">
          {children}
        </main>
        <Footer />
        <CartDrawer />
      </body>
    </html>
  );
}
