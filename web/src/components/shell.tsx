import { CartDrawer } from "./cart-drawer";
import { Footer } from "./footer";
import { Header } from "./header";

export function Shell({ children }: { children: React.ReactNode }) {
  return (
    <>
      <a href="#main" className="btn sr-only focus:not-sr-only focus:fixed focus:z-50 focus:m-3">
        Skip to content
      </a>
      <Header />
      <main id="main" className="flex-1">
        {children}
      </main>
      <Footer />
      <CartDrawer />
    </>
  );
}
