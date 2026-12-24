-- =============================================================================
-- Sango Fiora: tables for the new checkout, Razorpay webhook and product galleries
-- Run after 20261224_security_and_stock_fixes.sql. Safe to run more than once.
-- It only adds things, so the current site keeps working.
-- =============================================================================
begin;

create table if not exists public.shop_settings (
  id integer primary key default 1 check (id = 1),
  delivery_fee integer not null default 99 check (delivery_fee >= 0),
  free_delivery_above integer not null default 999 check (free_delivery_above >= 0),
  -- 0 hides GST everywhere in the new store. Set it to the real rate when the shop is registered.
  gst_percent integer not null default 0 check (gst_percent between 0 and 100),
  payment_window_minutes integer not null default 30 check (payment_window_minutes between 16 and 40),
  delivery_days integer not null default 4 check (delivery_days between 1 and 60)
);
alter table public.shop_settings
  add column if not exists name varchar(255),
  add column if not exists phone varchar(255),
  add column if not exists whatsapp varchar(255),
  add column if not exists email varchar(255),
  add column if not exists address varchar(255),
  add column if not exists instagram varchar(255);
-- Starts with the details the current site shows. After this they are changed in the table, not in code.
insert into public.shop_settings (id, name, phone, whatsapp, email, address, instagram)
values (1, 'Sango Fiora', '+91-88708 89222', '918870889222', 'sangofiora@gmail.com',
        'Sango Fiora, Salem, Tamil Nadu - 636001', 'https://instagram.com/sango_fiora')
on conflict do nothing;

create table if not exists public.product_images (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products(id) on delete cascade,
  url text not null,
  alt_text varchar(255),
  position integer not null default 0,
  cutout boolean not null default false
);
create index if not exists product_images_product_idx on public.product_images (product_id, position);
-- Every product starts its gallery with the photo it already has
insert into public.product_images (product_id, url, alt_text, position)
select p.id, p.image, left(p.name, 255), 0 from public.products p
where not exists (select 1 from public.product_images i where i.product_id = p.id);

create table if not exists public.payment_events (
  event_id varchar(255) primary key,
  event_type varchar(255),
  received_at timestamptz not null default now()
);

alter table public.orders
  add column if not exists payment_link_id varchar(255),
  add column if not exists payment_link_url text,
  add column if not exists payment_expires_at timestamptz,
  add column if not exists paid_at timestamptz,
  add column if not exists idempotency_key varchar(255),
  add column if not exists volume_discount integer default 0,
  add column if not exists volume_discount_percent integer default 0;
create unique index if not exists orders_idempotency_key_idx on public.orders (idempotency_key);
create index if not exists orders_unpaid_idx on public.orders (payment_expires_at) where status = 'Pending Payment';

-- Only the Java server uses these tables: no policies means no browser access
alter table public.shop_settings enable row level security;
alter table public.product_images enable row level security;
alter table public.payment_events enable row level security;
revoke all on public.shop_settings, public.product_images, public.payment_events from public, anon, authenticated;

commit;
