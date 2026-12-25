-- Sango Fiora: tables for a NEW, empty Supabase project. Run the files in this folder in order: 1, 2, 3.
-- For the old project use supabase/migrations instead. Only the Java server reads these tables; browsers have no access.

create table public.products (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null,
  variant text default '',
  category text not null,
  size text,
  pot_included boolean default true,
  price integer not null,
  mrp integer not null,
  discount integer default 0,
  compare_price integer check (compare_price > 0),
  rating numeric(2,1),
  reviews integer default 0,
  image text not null,
  description text,
  stock integer not null default 0,
  is_active boolean default true,
  is_sold_out boolean default false,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);
create index products_category_idx on public.products (category);

create table public.product_images (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products(id) on delete cascade,
  url text not null,
  alt_text varchar(255),
  position integer not null default 0,
  cutout boolean not null default false,
  kind varchar(10) not null default 'IMAGE' check (kind in ('IMAGE', 'VIDEO'))
);
create index product_images_product_idx on public.product_images (product_id, position);

create table public.orders (
  id uuid primary key default gen_random_uuid(),
  order_id text not null unique,
  user_id uuid,
  customer_name text not null,
  customer_phone text not null,
  customer_email text,
  shipping_address text not null,
  landmark text,
  pincode text not null,
  city text,
  state text,
  gstin text,
  payment_method text not null default 'ONLINE',
  payment_status text default 'Pending',
  txn_id text,
  subtotal integer default 0,
  mrp_total integer default 0,
  mrp_savings integer default 0,
  coupon_code text,
  coupon_discount integer default 0,
  volume_discount integer default 0,
  volume_discount_percent integer default 0,
  delivery_fee integer default 0,
  gst_amount integer default 0,
  net_total integer not null default 0,
  status text default 'Pending Payment',
  status_step integer default 0,
  est_delivery_date text,
  tracking_notes text,
  courier varchar(255),
  tracking_number varchar(255),
  tracking_url text,
  delivered_at timestamptz,
  refunded_amount integer,
  refund_id varchar(255),
  payment_link_id varchar(255),
  payment_link_url text,
  payment_expires_at timestamptz,
  paid_at timestamptz,
  idempotency_key varchar(255) unique,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);
create index orders_status_idx on public.orders (status);
create index orders_created_idx on public.orders (created_at desc);
create index orders_paid_idx on public.orders (paid_at);
create index orders_unpaid_idx on public.orders (payment_expires_at) where status = 'Pending Payment';

create table public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid references public.orders(id) on delete cascade,
  product_id uuid references public.products(id),
  product_name text not null,
  product_slug text,
  product_image text,
  product_variant text default '',
  product_category text default '',
  size text,
  price integer not null,
  mrp integer default 0,
  qty integer not null default 1,
  created_at timestamptz default now()
);
create index order_items_order_idx on public.order_items (order_id);
create index order_items_product_idx on public.order_items (product_id);

create table public.coupons (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  percent integer not null check (percent between 1 and 100),
  label text not null,
  min_subtotal integer default 0,
  is_active boolean default true,
  usage_limit integer,
  times_used integer default 0,
  expires_at timestamptz,
  first_time_only boolean not null default false,
  created_at timestamptz default now()
);

create table public.reviews (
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
create index reviews_product_idx on public.reviews (product_id, status);

create table public.enquiries (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  email text not null,
  phone text,
  subject text,
  message text not null,
  is_resolved boolean default false,
  created_at timestamptz default now(),
  constraint enquiries_input_valid check (
    char_length(trim(name)) between 1 and 120
    and email ~* '^[^@\s]+@[^@\s]+\.[^@\s]{2,}$' and char_length(email) <= 200
    and char_length(trim(message)) between 1 and 4100)
);

create table public.shop_settings (
  id integer primary key default 1 check (id = 1),
  delivery_fee integer not null default 99 check (delivery_fee >= 0),
  free_delivery_above integer not null default 999 check (free_delivery_above >= 0),
  gst_percent integer not null default 0 check (gst_percent between 0 and 100),
  payment_window_minutes integer not null default 30 check (payment_window_minutes between 16 and 40),
  delivery_days integer not null default 4 check (delivery_days between 1 and 60),
  name varchar(255),
  phone varchar(255),
  whatsapp varchar(255),
  email varchar(255),
  address varchar(255),
  instagram varchar(255)
);

create table public.site_pages (
  slug varchar(255) primary key,
  title varchar(255) not null,
  body text not null,
  position integer not null default 0,
  updated_at timestamptz default now()
);

create table public.payment_events (
  event_id varchar(255) primary key,
  event_type varchar(255),
  received_at timestamptz not null default now()
);

create table public.email_messages (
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
create index email_messages_waiting_idx on public.email_messages (next_attempt_at) where sent_at is null;

create table public.activity_log (
  id uuid primary key default gen_random_uuid(),
  actor varchar(255) not null,
  action varchar(255) not null,
  detail text,
  created_at timestamptz not null default now()
);
create index activity_log_created_idx on public.activity_log (created_at desc);

-- Row security on, no policies, no rights: a browser cannot read or change anything here
do $$
declare r record;
begin
  for r in select tablename from pg_tables where schemaname = 'public' loop
    execute format('alter table public.%I enable row level security', r.tablename);
  end loop;
end $$;
revoke all on all tables in schema public from public, anon, authenticated;
revoke all on all sequences in schema public from public, anon, authenticated;
alter default privileges in schema public revoke all on tables from anon, authenticated;
alter default privileges in schema public revoke all on sequences from anon, authenticated;

-- Photos and videos. Anyone can view the files; only the Java server can add them.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('products', 'products', true, 52428800,
        array['image/webp', 'image/jpeg', 'image/png', 'image/avif', 'video/mp4', 'video/webm'])
on conflict (id) do nothing;
