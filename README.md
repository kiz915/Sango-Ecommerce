# Sango Fiora

Online shop for artificial plants.

| Folder | What it is |
|---|---|
| `web/` | The shop and the admin. Next.js, React, Tailwind CSS |
| `backend/` | The API: products, prices, stock, coupons, orders, Razorpay, reviews, emails. Spring Boot, Java 21 |
| `supabase/` | Database changes, run by hand in the order of their dates. `supabase-schema.sql` is where they start from |

Products, photos, page texts and shop settings are in the database and edited in the admin. None of them are in this repository.

To put it online, follow [LAUNCH_GUIDE.md](LAUNCH_GUIDE.md).

## Run it on your computer

Needs Java 21 and Node.js 24.

```bash
cd backend && ./mvnw spring-boot:run     # http://localhost:8080
```

Without database settings it uses a temporary database with demo data. All settings are listed in `backend/src/main/resources/application.properties`.

```bash
cd web
cp .env.example .env.local
npm ci && npm run dev -- -p 3001         # http://localhost:3001
```

## Tests

```bash
cd backend && ./mvnw test
cd web && npx tsc --noEmit && npx eslint src
```

## How a payment works

1. The checkout sends the cart to the API, which works out the price itself, reserves the stock and makes a Razorpay order.
2. The customer pays in Razorpay's window on top of the checkout. The API checks the signature of the result.
3. The order is confirmed when Razorpay says it is paid: after that check, by the signed webhook, or when the order page asks.
4. Unpaid orders are cancelled after the time in Settings and their stock comes back. A payment that arrives too late is marked for refund.

## Later

Customer accounts and saved addresses, back-in-stock messages, WhatsApp updates, courier integration, GST invoices.
