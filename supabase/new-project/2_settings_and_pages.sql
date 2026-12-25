-- First shop details and page texts. After this they are changed in the admin.
insert into public.shop_settings (id, name, phone, whatsapp, email, address, instagram)
values (1, 'Sango Fiora', '+91-88708 89222', '918870889222', 'sangofiora@gmail.com',
        'Sango Fiora, Salem, Tamil Nadu - 636001', 'https://instagram.com/sango_fiora');

insert into public.site_pages (slug, title, body, position) values
  ('about', 'About us', 'We are Sango Fiora, an artificial plant shop in Tamil Nadu, India.

We sell artificial plants and trees for homes, offices, salons and shops. They need no water, no sunlight and no pruning. Dust them now and then with a dry cloth.

## Buying for an office or a project?

Send us a message on the [contact page](/contact) with the plants and quantities you need.', 0),
  ('delivery', 'Delivery', '## Where we deliver

We deliver across India.

## Cost and time

The delivery charge is shown on every plant, in your cart and at checkout before you pay. The expected date is on your order page. It is an estimate: remote areas and large trees can take longer.

## Following your order

Use the link in your order email, or [find your order](/track) with your order number and phone number.

## Damaged on the way

Send us a photo of the plant and its packaging within 24 hours of delivery. We will replace it free of charge. See [returns and refunds](/returns).', 1),
  ('returns', 'Returns and refunds', '## Cancelling an order

You can cancel within 1 hour of ordering. Call or message us with your order number. After that we begin preparing your order, so contact us and we will tell you what is possible.

## Damaged or wrong plants

Send a photo of the plant and its packaging within 24 hours of delivery, with your order number, by email or WhatsApp. We will send a free replacement.

## Refunds

If your order is cancelled in time, or we cannot send a replacement, we refund you through Razorpay to the account you paid from. Your bank decides how long it takes to appear.

## Your legal rights

Nothing here limits your rights under Indian consumer law.', 2),
  ('privacy', 'Privacy', '## What we collect

- Your name, email, phone number and delivery address when you order.
- Your orders, your reviews and the messages you send us.

## How we use it

To deliver your orders, take payment, send you order updates, answer your questions and prevent misuse.

## Who we share it with

- Razorpay, to take payments. We never see your full card details.
- Supabase, which stores our orders.
- Railway, which hosts this website.
- Resend, which sends our emails.
- Delivery companies, who need your name, address and phone number.

We do not sell your information.

## What is stored in your browser

Your cart, so it is still there when you come back. We do not use advertising or tracking cookies.

## Your choices

[Contact us](/contact) to see, correct or delete your information. We may need to keep order records where the law requires it.', 3),
  ('terms', 'Terms', '## Our plants

All our plants are artificial. Many are finished by hand, so the size, shade and leaf arrangement can differ slightly from the photos.

## Prices and payment

Prices are in Indian rupees. You pay online through Razorpay. The full amount is shown before you pay.

## Orders

Your order is confirmed once the payment succeeds. Unpaid orders are cancelled automatically. If a plant is unavailable, or was listed with an obvious pricing mistake, we may cancel the order and refund what you paid.

## Delivery, returns and privacy

See [delivery](/delivery), [returns and refunds](/returns) and [privacy](/privacy).

## Law

These terms are governed by the laws of India.', 4);

-- Starter coupons, switched off. Switch on the ones you want in the admin.
insert into public.coupons (code, percent, label, min_subtotal, is_active) values
  ('WELCOME10', 10, '10% off', 0, false),
  ('PLANTLOVE15', 15, '15% off', 0, false),
  ('BULK20', 20, '20% off large orders', 5000, false),
  ('SANGO10', 10, '10% off', 0, false);
