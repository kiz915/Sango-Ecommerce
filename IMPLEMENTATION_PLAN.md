# Sango Fiora: rebuild plan

Status: approved direction, in progress. The current site stays as it is until launch.

## Decisions

| Question | Decision |
|---|---|
| Server | Spring Boot (Java) stays. It owns prices, stock, orders and payments |
| Frontend | Next.js, in `web/`. It reads everything from the Java API |
| Cash on delivery | Removed. Payment is online through Razorpay only |
| Design skills | `frontend-app-builder` (layout and look), `shadcn-best-practices` (accessible components, consistent colours), `react-best-practices` (speed) |
| Guest checkout | Yes, unless the owner says otherwise |
| GST | Off for now. Setting `gst_percent` in shop settings turns it on everywhere |
| Supabase | The owner runs both SQL files at the end, before launch |
| Crossed-out prices | Hidden until the owner supplies real original prices |

## What I found

| Area | Today | Problem |
|---|---|---|
| Products | 75 products in `_data/plants.json`, pages generated from that file | A product added in admin has no page of its own that Google can read until the code is changed and rebuilt |
| Photos | About 185 files in `public/plants` and `src/images`, saved in git. Store photos are at most 600 px | Blurry on modern phones, and only changeable through code |
| Cut-out photos | Backgrounds were removed by a simple script | Leftover walls and floors, damaged pots, supplier codes visible on some |
| Original photos | 79 files in `_xlsx-media`, 68 of them 800 px or larger | Good enough to redo most of them properly |
| Photos per product | One | No gallery |
| Reviews | A made-up number per product in the data; no reviews table | Nothing real to show |
| Admin | Dashboard, products, orders, coupons, enquiries | No reviews, customers, reports, returns, categories, page content or activity log |
| Payments | Razorpay opens as a popup on `/payment/`; server code is not in the project | Webhook handling can't be checked |
| Database | Logged-out visitors are still refused live products (checked today) | The migration of 24 December has not been run |
| Hardcoded values | Database address, site address, phone and similar, repeated across about 20 files | Easy to miss one when something changes |
| Stripe | No working Stripe code left. Mentions remain in the CORS settings, old documents, old scripts and sample CSV rows | Clean up |

## Architecture (recommended)

- **Next.js** (`web/`) for the store and the admin. Product pages are made from the Java API, so a product added in admin is live and readable by Google within about a minute, with no code change.
- **Supabase** stays: database, sign-in, photo storage.
- **Spring Boot** is the API: products, prices, coupons, stock, orders, Razorpay and its webhook.
- **Razorpay** is called only from the Java server.
- **Railway** stays as the host, with two services: the Java API and the Next.js site.
- The API address is a setting (`API_URL`), not code.

Existing product addresses (`/products/<slug>/`) stay the same so Google results keep working.

## Phases

Each phase ends with working software. The current site stays live until phase 8.

### 1. Foundation
- New app on its own branch; settings only in environment variables; shop details (phone, address, delivery fee, free delivery limit) in a database settings table that admin can edit.
- Full database structure saved as migrations, including the live functions that are missing from the project.
- Automatic checks on every change: types, tests, build.

### 2. Products and photos
- New tables: `product_images` (many per product, ordered, one main photo, alt text), `categories`.
- Import the 75 products and their photos into Supabase once, then delete them from the code.
- Redo background removal from the originals with a proper AI cut-out model, on one consistent backdrop. I check every result by eye and list the ones that need a new photo.
- Photos are delivered resized in modern formats.

### 3. Design system and store pages
- New visual direction, agreed on one sample (home page and product page) before the rest is built.
- Rebuilt: home, shop with filters, category, product with gallery and zoom, search, cart, wishlist, sign-in, account, about, contact, policies, 404.
- Designed for phones first, keyboard and screen-reader friendly.

### 4. Checkout, Razorpay and webhook
1. **Buy now** or **Cart** opens checkout: name, phone, email, address.
2. **Proceed to payment** creates the order as *Pending payment*, reserves stock, and sends the customer to Razorpay's own payment page.
3. Razorpay returns the customer to the order page.
4. The server confirms the payment with Razorpay, then shows *Order placed*. If confirmation is still on its way, the page says so and updates itself.

Webhook rules: signature checked on the raw request; each event processed once, even if sent twice; amount and currency compared with the order; the order is confirmed by the webhook even if the customer closes the browser; a payment arriving for a cancelled order is flagged for refund. The payment link expires before the stock is released.

`payment.html` is removed.

### 5. Reviews and ratings
- 1 to 5 stars, text and up to 5 photos, only from customers whose order was delivered.
- Admin approves, hides or replies.
- Average and star breakdown on the product page, sent to Google only when real reviews exist.

### 6. Admin
- **Dashboard:** sales by day, best sellers, low stock, unpaid and failed payments.
- **Products:** many photos with drag to reorder, bulk price and stock changes, categories, drafts, Google title and description.
- **Orders:** status steps, courier and tracking number, GST invoice, cancel and refund through Razorpay, export.
- **Also:** customers, reviews, returns, coupons, enquiries, home page banners, shop settings.
- **Activity log:** who changed what and when.

### 7. Features shoppers expect
- **Must have:** order emails, delivery check by pincode, saved addresses, guest checkout, GST invoice download, cancel and return requests, order tracking, related products.
- **Good next:** back-in-stock alert, recently viewed, abandoned cart reminder, WhatsApp updates, courier integration.
- **Later:** size guide against a room, bundles, gift notes, "view in your room".

### 8. Security, speed, SEO, launch
- **Security:** database rules tested for guest, customer and admin; two-step login for admins; admin at an unlisted address, not linked and not indexed; rate limits on sign-in, checkout, reviews, contact and coupons; security headers; server keys never sent to the browser.
- **Speed target:** main content within 2.5 seconds on a mid-range phone on 4G.
- **SEO:** unique titles and descriptions, product and breadcrumb data, automatic sitemap, category text, share images, redirects.
- **Scaling:** content cached at the edge first. More than one server copy only when traffic needs it; the rate limits are stored centrally so that stays possible.
- **Clean-up:** delete the old site pages, the photos and product files in git, and withdraw browser access to the old `place_order` database function.
- **Launch:** staging site, Razorpay test payments (paid, failed, closed browser, duplicate webhook, refund), one small real payment, then switch. The old version stays ready to switch back to.

## Needed from the owner
- Run `20261224_security_and_stock_fixes.sql`, then `20261225_checkout_and_product_photos.sql`, in Supabase.
- Supabase sign-in on this computer (`npx supabase login`) to save the live database and payment function.
- Razorpay **test** keys, entered by the owner in the hosting settings, not in chat.
- An email sending account and the shop's domain.
- Legal business name and a grievance contact. GSTIN and the GST rate only when GST is switched on. An accountant should confirm the tax and legal details.
- Real original prices. The current crossed-out prices are generated.

## Limits
- A blurred original can't be made truly sharp. Those plants need a new photo.
- No site is free of mistakes. Each phase is tested, and known gaps are listed when it ends.
