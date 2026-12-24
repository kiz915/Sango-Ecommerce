-- =============================================================================
-- Sango Fiora: admin, reviews, emails, page texts, order tracking and photo storage
-- Run after 20261225_checkout_and_product_photos.sql. Safe to run more than once.
-- It does not remove anything, so the current site keeps working.
-- =============================================================================
begin;

alter table public.products add column if not exists compare_price integer check (compare_price > 0);
alter table public.product_images add column if not exists kind varchar(10) not null default 'IMAGE' check (kind in ('IMAGE', 'VIDEO'));

alter table public.orders
  add column if not exists courier varchar(255),
  add column if not exists tracking_number varchar(255),
  add column if not exists tracking_url text,
  add column if not exists delivered_at timestamptz,
  add column if not exists refunded_amount integer,
  add column if not exists refund_id varchar(255);
create index if not exists orders_created_idx on public.orders (created_at desc);
create index if not exists orders_paid_idx on public.orders (paid_at);
create index if not exists order_items_order_idx on public.order_items (order_id);

alter table public.enquiries add column if not exists is_resolved boolean default false;
update public.enquiries set is_resolved = false where is_resolved is null;

-- From now on a plant is sold out exactly when its stock is 0
update public.products set stock = 0 where is_sold_out and stock > 0;

create table if not exists public.reviews (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products(id) on delete cascade,
  order_id uuid not null references public.orders(id) on delete cascade,
  customer_name varchar(255) not null,
  rating integer not null check (rating between 1 and 5),
  body text,
  reply text,
  status varchar(20) not null default 'PENDING' check (status in ('PENDING', 'PUBLISHED', 'HIDDEN')),
  created_at timestamptz not null default now(),
  unique (order_id, product_id)
);
create index if not exists reviews_product_idx on public.reviews (product_id, status);

create table if not exists public.email_messages (
  id uuid primary key default gen_random_uuid(),
  dedupe_key varchar(255) not null unique,
  recipient varchar(255) not null,
  subject varchar(255) not null,
  html text not null,
  attempts integer not null default 0,
  next_attempt_at timestamptz not null default now(),
  sent_at timestamptz,
  last_error text,
  created_at timestamptz not null default now()
);
create index if not exists email_messages_waiting_idx on public.email_messages (next_attempt_at) where sent_at is null;

create table if not exists public.activity_log (
  id uuid primary key default gen_random_uuid(),
  actor varchar(255) not null,
  action varchar(255) not null,
  detail text,
  created_at timestamptz not null default now()
);
create index if not exists activity_log_created_idx on public.activity_log (created_at desc);

create table if not exists public.site_pages (
  slug varchar(255) primary key,
  title varchar(255) not null,
  body text not null,
  position integer not null default 0,
  updated_at timestamptz default now()
);
-- First texts. After this they are changed in the admin, and running this file again leaves them alone.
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

These terms are governed by the laws of India.', 4)
on conflict (slug) do nothing;

-- Replaces the generated product texts, which described living plants. Texts written by hand are left alone.
update public.products p set description = d.text
from (values
  ('Rose Plant', 'Open roses and buds on thin green stems.'),
  ('Fiddle Leaf Fig', 'Large, wavy leaves shaped like a violin, with clear veins. A strong shape for an empty corner.'),
  ('Fan Palm Tree', 'Round leaves that open like a hand fan.'),
  ('Ficus Benjamina Tree', 'Many small, pointed leaves that make a full, soft crown.'),
  ('Dracaena Marginata Plant', 'Long, narrow leaves that spread out from the top of bare stems.'),
  ('Dracaena Marginata', 'Long, narrow leaves that spread out from the top of bare stems.'),
  ('Common Fig Tree', 'Broad, lobed fig leaves with small figs along the branches.'),
  ('Citrus Tree', 'Glossy green leaves with citrus fruit on the branches.'),
  ('Philodendron Selloum', 'Deeply cut leaves on long stems that spread wide.'),
  ('Areca Palm Tree', 'Feathery palm leaves that arch out from many thin stems.'),
  ('Paradise Palm Tree', 'Long palm leaves that rise and arch from the centre.'),
  ('Sago Palm Tree', 'Stiff, narrow leaflets on fronds that open in a circle.'),
  ('Tropical Green Foliage Tree', 'Full green leaves on a small tree, for a shelf or the floor.'),
  ('Olive Tree', 'Slim grey-green leaves on fine branches, for a light, open look.'),
  ('Bamboo Tree', 'Thin upright canes with narrow leaves. Works well as a soft screen.'),
  ('Elephant Ear Plant', 'Very large, heart-shaped leaves on tall stems.'),
  ('Topiary Bay Laurel', 'Two clipped balls of leaves, one above the other. A pair looks good beside a door.'),
  ('Dracaena Fragrans', 'Long, arching strap leaves around an upright stem.'),
  ('Calathea Orbifolia', 'Wide, rounded leaves with pale stripes.'),
  ('Rubber Plant', 'Thick, smooth oval leaves on an upright stem.'),
  ('Phoenix Palm Tree', 'Fine, feathery fronds that arch out from the centre.'),
  ('Ming Aralia Tree', 'Fine, lacy leaves on branching stems.'),
  ('Swiss Cheese Plant', 'Large leaves with the natural splits and holes of a monstera.'),
  ('Snake Plant', 'Stiff, upright leaves that take up very little floor space.'),
  ('Aloe Vera', 'Thick, pointed leaves that grow from the centre.'),
  ('China Doll Tree', 'Small, glossy leaves that make a light, full crown.'),
  ('Dracaena Lemon Lime', 'Long leaves striped in lime and dark green.'),
  ('Bird of Paradise', 'Tall, paddle-shaped leaves on long stems.'),
  ('Banana Tree', 'Long, broad banana leaves that arch out from the stem.'),
  ('Ficus Plant', 'Dense green leaves on branching stems.'),
  ('Mini Fan Palm Tree', 'Small fan-shaped leaves on slim stems.'),
  ('Cherry Blossom Tree', 'Branches covered in small blossoms.'),
  ('Agave Plant', 'Thick, pointed leaves that open like a star.'),
  ('Banyan Ficus Tree', 'A thick trunk with a full crown of green leaves.'),
  ('Slim Mango Tree', 'Long mango leaves on a narrow tree, for tight spaces.'),
  ('Banana Leaf Tree', 'Tall stems with long, broad banana leaves.')
) as d(name, text)
where p.name = d.name and p.description ilike '%standing approximately%';

-- Only the Java server uses these tables: no policies means no browser access
alter table public.reviews enable row level security;
alter table public.email_messages enable row level security;
alter table public.activity_log enable row level security;
alter table public.site_pages enable row level security;
revoke all on public.reviews, public.email_messages, public.activity_log, public.site_pages from public, anon, authenticated;

-- Photo and video storage. Anyone can view the files; only the Java server can add them.
do $$
begin
  if to_regclass('storage.buckets') is null then
    raise notice 'Storage is not available here: create a public bucket called "products" by hand.';
    return;
  end if;
  insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
  values ('products', 'products', true, 52428800,
          array['image/webp', 'image/jpeg', 'image/png', 'image/avif', 'video/mp4', 'video/webm'])
  on conflict (id) do update set public = true, file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;
end $$;

commit;
