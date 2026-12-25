# Launch guide

Do the steps in order. The old site stays online and untouched until step 8.
**Do not merge this branch into `main` before then:** the old service is built from `main`, and its files are no longer in this branch.
Type keys only into the Render, Supabase, Razorpay and Resend websites. Never put them in a chat or in the code.

## 1. Database (Supabase): done on 25 December 2026

The project `sango-fiora` is in the client's Supabase account (Free plan, Mumbai). Its tables, 75 starter plants, page texts and photo storage are ready.
It was made with the three files in `supabase/new-project`. Do not run the files in `supabase/migrations` or `supabase/after-launch.sql` on it: those are for the old project.

- **Database password:** Supabase, Database, Settings, Reset database password. Type it straight into Render in step 3.
- **Coupons** start switched off. Switch on the ones you want in the admin.
- **The old project** is untouched. Orders made there do not appear in the new shop. Keep it until every old order is finished.

## 2. Accounts

| Where | What to do |
|---|---|
| **Razorpay** | Switch to Test mode. Account & Settings, API keys: make a test key. Start the KYC now, because live payments need it |
| **Resend** | Make an account, add your domain, and add the DNS records it shows. Then make an API key |
| **Supabase**, Authentication | Sign In / Providers: Google on. Multi-Factor: TOTP on |

## 3. Render: both servers

`render.yaml` tells Render everything except the private values.

1. Sign up at [render.com](https://render.com) with the client's email. Connect GitHub and allow the repository `Sango-Ecommerce`.
2. **New, Blueprint.** Choose the repository and the branch `fix/security-and-storefront`.
3. Fill in the values it asks for:

| Name | Value |
|---|---|
| `SPRING_DATASOURCE_URL` | Supabase, Connect, **Session pooler** (port 5432), written as `jdbc:postgresql://HOST:5432/postgres?sslmode=require` |
| `SPRING_DATASOURCE_USERNAME` | The user shown there: `postgres.dsntocssnmqyeeeltfiy` |
| `SPRING_DATASOURCE_PASSWORD` | The database password |
| `SUPABASE_SERVICE_KEY` | Supabase, API keys: the secret key |
| `SUPABASE_ANON_KEY` | Supabase, API keys: the publishable key |
| `ADMIN_EMAILS` | The owner's Google email address |
| `ADMIN_PATH` | A private word of 8 or more letters and numbers |
| `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET` | The test key |
| `RESEND_API_KEY` | From Resend |
| `MAIL_FROM` | `Sango Fiora <orders@YOUR-DOMAIN>` |

4. Press **Deploy Blueprint**. The website reads the plants while it is built, so its first build can fail because the Java server is not ready yet.
   Wait until `sango-fiora-api` shows **Live**, then open `sango-fiora`, **Manual Deploy, Deploy latest commit**.

`SITE_URL` below means the address Render shows for `sango-fiora`. The admin is at `SITE_URL/manage/ADMIN_PATH`. Save that link. Nothing on the site links to it.

## 4. The free plan is only for testing

A free server sleeps after 15 minutes without visitors. The Java server then needs about 2 to 3 minutes to start (an estimate), and until then checkout and the admin do not answer.
Payment messages, emails, stock release and the daily backup wait while it sleeps. **Open the shop a few minutes before you test.**

## 5. Connect them

1. **Supabase**, Authentication, URL Configuration, Redirect URLs: add the full admin address.
2. **Razorpay** (Test mode), Webhooks: add `SITE_URL/api/webhooks/razorpay`, the secret that Render made (`sango-fiora-api`, Environment, `RAZORPAY_WEBHOOK_SECRET`), and the event `payment_link.paid`.
3. Open the admin, sign in with Google and set up the authenticator app. Keep a second device or a copy of the setup key: without it you cannot get in.
4. **Supabase**, Authentication: turn off "Allow new users to sign up".

## 6. Fill the shop

1. **Plants, Upload many photos:** choose all files in `backend/uploads/plants` on this computer. This moves every photo into Supabase. Until then the plants show without photos.
2. **Settings:** phone, WhatsApp, email, address, delivery charge.
3. **Pages:** read Returns, Privacy and Terms, and add the legal business name. Have someone who knows Indian consumer law check them.
4. **Plants:** check every price, stock count and description. Old prices that were made up are not shown.
5. New photos are needed for Sago Palm (has none), Cherry Blossom and the 150 cm Topiary.

## 7. Test with test money

Tick each one:

- [ ] Buy a plant on a phone and pay with a [Razorpay test method](https://razorpay.com/docs/payments/payments/test-card-details/). "Order placed" appears.
- [ ] Buy again, pay, and close the browser before returning. The order still turns to paid (this tests the webhook).
- [ ] Start a payment and cancel it. The order stays unpaid, and later its stock comes back.
- [ ] The customer email and the owner email arrive, and not in spam.
- [ ] Mark an order as sent with a tracking number. The customer gets the email.
- [ ] Refund an order. It shows in Razorpay.
- [ ] Mark an order as delivered, write a review from the email link, and approve it.
- [ ] Add a plant with a photo and a video (MP4; iPhone MOV files are refused). It shows in the shop.
- [ ] Sign in to the admin with another Google account. It is refused.
- [ ] Admin, Settings, Backups shows today as the last backup (it takes a few minutes after the server starts). Press "Download a backup now" and keep the file somewhere private.

## 8. Go live

1. **Paid plan first.** In `render.yaml` change both `plan: free` lines to `plan: 0.5c-512mb` ($7 a month each in December 2026) and push. If the Java server runs out of memory, give it `1c-2g`.
2. Razorpay in Live mode: make a live key and a live webhook. Put them into the variables of `sango-fiora-api`.
3. Move your domain from the old service to `sango-fiora` (Settings, Custom Domains). In Cloudflare, set the record to "DNS only". In `render.yaml` replace the `fromService` line of `SITE_URL` and of `FRONTEND_URL` with `value: https://YOUR-DOMAIN` and push. Change the Supabase redirect address and the webhook address too.
4. Buy the cheapest plant with real money, then refund it in the admin.
5. Wait until the old site has no unpaid orders in progress.
6. Stop the old Railway service. Delete it after a week without problems. Then merge the branch into `main` and set both Render services to `main`.
7. [Google Search Console](https://search.google.com/search-console): add the domain and send in `SITE_URL/sitemap.xml`.

**To go back** before point 6: move the domain back to the old service.

## Backups

The server saves one copy of the shop's data each day to a private Supabase folder called `backups`, and keeps 30 days. It makes the folder itself.
These copies are in the same Supabase project as the shop. **Once a week, download one** (Admin, Settings, Backups), so you still have your data if the whole project is lost.
Photo files are not in the backup. Keep the originals.

**To bring data back:**

1. Get the copy: your downloaded `.sql` file, or Supabase, Storage, `backups` (unpack the `.gz` first).
2. Download a fresh backup too, in case you need to undo this.
3. Paste the copy into Supabase, SQL Editor, and run it. Missing rows come back. Rows that still exist are not changed.
4. To return to that day completely, remove the two dashes in front of `truncate` before you run it. **Everything newer than the copy is then lost.**

If the file is too big for the SQL Editor, run it with `psql` and the connection address from Supabase, Connect.
