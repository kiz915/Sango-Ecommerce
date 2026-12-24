-- =============================================================================
-- Sango Fiora: guest catalogue access, stock release, and access-control fixes
-- HOW TO RUN: Supabase Dashboard -> SQL Editor -> paste this whole file -> Run.
-- It runs as one transaction: if any check at the end fails, nothing is changed.
-- Safe to run more than once.
-- =============================================================================
begin;

-- 1. Guests could not load products -------------------------------------------
-- Policies that call is_admin() applied to everyone, but guests may not execute it,
-- so Postgres refused the whole query. Limit those policies to signed-in users.
do $$
declare r record;
begin
  for r in
    select schemaname, tablename, policyname from pg_policies
    where schemaname = 'public'
      and (coalesce(qual, '') || coalesce(with_check, '')) ilike '%is_admin(%'
      and roles && array['public', 'anon']::name[]
  loop
    execute format('alter policy %I on %I.%I to authenticated', r.policyname, r.schemaname, r.tablename);
  end loop;
end $$;

drop policy if exists "Guests can read active products" on public.products;
create policy "Guests can read active products" on public.products
  for select to anon using (is_active = true);
grant select on public.products to anon;

-- 2. Customers must not be able to change their own role ------------------------
-- They may edit only these profile fields. Rows are created by the sign-up trigger.
revoke insert, update, delete on public.profiles from public, anon, authenticated;
grant update (full_name, phone, avatar_url) on public.profiles to authenticated;

-- 3. Orders may only be created by place_order(), which computes prices itself ---
-- Direct inserts would let a customer write their own total or a "Paid" status.
drop policy if exists "Users can insert own orders" on public.orders;
drop policy if exists "Users can insert own order items" on public.order_items;
revoke insert on public.orders, public.order_items from public, anon, authenticated;

-- 4. Give back stock held by abandoned online payments ---------------------------
-- The payment page allows 30 minutes; 45 leaves room for a payment already under way.
drop function if exists public.release_unpaid_orders();
create function public.release_unpaid_orders() returns integer
language plpgsql security definer set search_path = public as $$
declare o record; n integer := 0;
begin
  for o in
    select id, coupon_code from public.orders
    where upper(coalesce(payment_method, 'COD')) <> 'COD'
      and coalesce(payment_status, 'Pending') in ('Pending', 'Failed')
      and status in ('Pending Payment', 'Order Placed')
      and created_at < now() - interval '45 minutes'
    order by created_at
    for update skip locked
  loop
    update public.products p
       set stock = coalesce(p.stock, 0) + i.qty, is_sold_out = false, updated_at = now()
      from (select product_id, sum(qty)::int as qty from public.order_items
            where order_id = o.id and product_id is not null group by product_id) i
     where p.id = i.product_id;

    if o.coupon_code is not null then
      update public.coupons set times_used = greatest(0, times_used - 1)
       where upper(code) = upper(o.coupon_code);
    end if;

    update public.orders
       set status = 'Cancelled', status_step = 0, updated_at = now(),
           tracking_notes = 'Payment was not completed in time, so the items were released.'
     where id = o.id;
    n := n + 1;
  end loop;
  return n;
end $$;
revoke execute on function public.release_unpaid_orders() from public, anon, authenticated;

-- 5. place_order(): the 26 Nov version dropped the stock release and the name, phone,
--    address and item-count checks. This restores them and changes nothing else.
CREATE OR REPLACE FUNCTION public.place_order(p jsonb)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
declare
  uid uuid := auth.uid();
  v_order_id text; v_oid uuid; v_created timestamptz;
  v_sub int := 0; v_mrp int := 0; v_cnt int := 0;
  v_vol int := 0; v_cpn int := 0; v_del int; v_gst int; v_net int; v_taxable int;
  v_code text := nullif(upper(trim(coalesce(p->>'couponCode',''))), '');
  v_method text := case when upper(coalesce(p->>'paymentMethod','COD')) = 'COD' then 'COD' else 'ONLINE' end;
  v_initial_status text := case when v_method = 'COD' then 'Order Placed' else 'Pending Payment' end;
  v_initial_step int := case when v_method = 'COD' then 1 else 0 end;
  v_initial_notes text := case when v_method = 'COD' then 'Order received and queued for Quality Inspection.' else 'Awaiting online payment confirmation.' end;
  v_phone text := right(regexp_replace(coalesce(p->>'customerPhone',''), '\D', '', 'g'), 10);
  v_pin text := regexp_replace(coalesce(p->>'pincode',''), '\D', '', 'g');
  v_prior_orders bigint := 0;
  it jsonb; prod record; cp record; qty int;
begin
  if uid is null then raise exception 'Please sign in to place an order'; end if;
  if char_length(trim(coalesce(p->>'customerName',''))) < 2 then raise exception 'Please enter your full name'; end if;
  if v_phone !~ '^[6-9][0-9]{9}$' then raise exception 'Please enter a valid 10-digit mobile number'; end if;
  if char_length(trim(coalesce(p->>'shippingAddress',''))) < 8 then raise exception 'Please enter your complete delivery address'; end if;
  if v_pin !~ '^[1-9][0-9]{5}$' then raise exception 'Please enter a valid 6-digit pincode'; end if;
  if jsonb_typeof(p->'items') <> 'array' or jsonb_array_length(p->'items') = 0 then
    raise exception 'Your cart is empty';
  end if;
  if jsonb_array_length(p->'items') > 60 then raise exception 'Too many items in one order'; end if;

  perform public.release_unpaid_orders();

  loop
    v_order_id := 'SANGO-' || (100000 + floor(random() * 900000))::int;
    exit when not exists (select 1 from public.orders where order_id = v_order_id);
  end loop;

  insert into public.orders (order_id, user_id, customer_name, customer_phone, customer_email, shipping_address, landmark,
    pincode, city, state, gstin, payment_method, payment_status, status, status_step, tracking_notes, est_delivery_date)
  values (v_order_id, uid, trim(p->>'customerName'), v_phone, nullif(trim(coalesce(p->>'customerEmail','')),''),
    trim(p->>'shippingAddress'), nullif(trim(coalesce(p->>'landmark','')),''), v_pin,
    nullif(trim(coalesce(p->>'city','')),''), nullif(trim(coalesce(p->>'state','')),''), nullif(trim(coalesce(p->>'gstin','')),''),
    v_method, case when v_method = 'COD' then 'Pending (COD)' else 'Pending' end, v_initial_status, v_initial_step, v_initial_notes,
    to_char(now() + interval '4 days', 'Dy, DD Mon'))
  returning id, created_at into v_oid, v_created;

  for it in select * from jsonb_array_elements(p->'items') loop
    qty := greatest(1, least(50, coalesce(nullif(it->>'qty','')::int, 1)));
    select * into prod from public.products where slug = it->>'productSlug' and is_active for update;
    if not found then raise exception 'An item in your cart is no longer available. Please review your cart.'; end if;
    if prod.is_sold_out or coalesce(prod.stock,0) < qty then
      raise exception '% is out of stock or has fewer than % units left', prod.name, qty;
    end if;
    update public.products set stock = stock - qty, is_sold_out = (stock - qty) <= 0, updated_at = now() where id = prod.id;
    insert into public.order_items (order_id, product_id, product_name, product_slug, product_image, product_variant, product_category, size, price, mrp, qty)
    values (v_oid, prod.id, prod.name, prod.slug, prod.image, coalesce(prod.variant,''), prod.category, prod.size, prod.price, prod.mrp, qty);
    v_sub := v_sub + prod.price * qty;
    v_mrp := v_mrp + prod.mrp * qty;
    v_cnt := v_cnt + qty;
  end loop;

  v_vol := 0;

  if v_code is not null then
    select * into cp from public.coupons where upper(code) = v_code and is_active
      and (expires_at is null or expires_at > now())
      and (usage_limit is null or times_used < usage_limit) for update;
    if found and v_sub >= coalesce(cp.min_subtotal, 0) then
      if cp.first_time_only then
        select count(*) into v_prior_orders from public.orders
        where user_id = uid and id <> v_oid and coalesce(status, '') <> 'Cancelled';
      end if;
      if not cp.first_time_only or v_prior_orders = 0 then
        v_cpn := round(v_sub * cp.percent / 100.0);
        update public.coupons set times_used = times_used + 1 where id = cp.id;
      else
        v_code := null;
      end if;
    else
      v_code := null;
    end if;
  end if;

  v_del := case when v_sub >= 999 then 0 else 99 end;
  v_taxable := greatest(0, v_sub - v_cpn);
  v_net := v_taxable + v_del;
  v_gst := round(v_taxable * 0.18 / 1.18);

  update public.orders set subtotal = v_sub, mrp_total = v_mrp, mrp_savings = greatest(0, v_mrp - v_sub),
    volume_discount = 0, coupon_code = v_code, coupon_discount = v_cpn, delivery_fee = v_del,
    gst_amount = v_gst, net_total = v_net where id = v_oid;

  return jsonb_build_object('orderId', v_order_id, 'id', v_oid, 'netTotal', v_net, 'subtotal', v_sub,
    'couponCode', v_code, 'couponDiscount', v_cpn, 'volumeDiscount', 0, 'deliveryFee', v_del, 'gstAmount', v_gst,
    'paymentMethod', v_method, 'status', v_initial_status, 'createdAt', v_created);
end;
$$;

revoke execute on function public.place_order(jsonb) from public, anon;
grant execute on function public.place_order(jsonb) to authenticated;

-- 6. Also release every 10 minutes, so a plant is not stuck as "sold out" until the
--    next order. Needs the pg_cron extension (Dashboard -> Database -> Extensions).
do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.schedule('release-unpaid-orders', '*/10 * * * *', 'select public.release_unpaid_orders()');
  else
    raise notice 'pg_cron is not enabled: stock will be released only when the next order is placed.';
  end if;
end $$;

-- 7. Contact form limits, enforced by the database (existing rows are left alone) --
alter table public.enquiries drop constraint if exists enquiries_input_valid;
alter table public.enquiries add constraint enquiries_input_valid check (
  char_length(trim(name)) between 1 and 120
  and email ~* '^[^@\s]+@[^@\s]+\.[^@\s]{2,}$' and char_length(email) <= 200
  and char_length(trim(message)) between 1 and 4100
) not valid;

-- 8. Checks: any failure here undoes everything above ------------------------------
do $$
begin
  if has_column_privilege('authenticated', 'public.profiles', 'role', 'UPDATE') then
    raise exception 'Check failed: customers can still change their role';
  end if;
  if has_table_privilege('authenticated', 'public.orders', 'INSERT') then
    raise exception 'Check failed: customers can still insert orders directly';
  end if;
  set local role anon;
  perform 1 from public.products limit 1;   -- errors if guests are still blocked
  reset role;
end $$;

commit;
