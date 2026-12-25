import type { Metadata } from "next";
import { Anek_Latin, Marcellus } from "next/font/google";
import { getShop } from "@/lib/api";
import "./globals.css";

const anek = Anek_Latin({ variable: "--font-anek", subsets: ["latin"], axes: ["wdth"] });
const marcellus = Marcellus({ variable: "--font-marcellus", weight: "400", subsets: ["latin"] });

export async function generateMetadata(): Promise<Metadata> {
  const shop = await getShop();
  return {
    metadataBase: new URL(process.env.SITE_URL!),
    title: { default: `Artificial plants and trees | ${shop.name}`, template: `%s | ${shop.name}` },
    description: `Artificial plants and trees for homes and offices, delivered across India by ${shop.name}.`,
  };
}

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en-IN" className={`${anek.variable} ${marcellus.variable} antialiased`}>
      <body className="flex min-h-dvh flex-col">{children}</body>
    </html>
  );
}
