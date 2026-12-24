-- =============================================================================
-- Sango Fiora: close the old doors
-- RUN ONLY AFTER the new site is live and the old one is switched off: it stops the old site from working.
-- The old site let browsers talk to the database directly. The new one goes through the Java server,
-- so browsers no longer need any access. No customer data is deleted.
-- =============================================================================
begin;

do $$
declare r record;
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    execute $c$select cron.unschedule(jobid) from cron.job where jobname = 'release-unpaid-orders'$c$;
  end if;
  for r in select tablename, policyname from pg_policies where schemaname = 'public' loop
    execute format('drop policy %I on public.%I', r.policyname, r.tablename);
  end loop;
  for r in select tablename from pg_tables where schemaname = 'public' loop
    execute format('alter table public.%I enable row level security', r.tablename);
  end loop;
end $$;

revoke all on all tables in schema public from public, anon, authenticated;
revoke all on all sequences in schema public from public, anon, authenticated;
alter default privileges in schema public revoke all on tables from anon, authenticated;
alter default privileges in schema public revoke all on sequences from anon, authenticated;

-- Order rules now live in the Java server. is_admin() contained email addresses.
drop trigger if exists on_auth_user_created on auth.users;
do $$
declare r record;
begin
  for r in
    select p.oid::regprocedure as f from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proname in ('place_order', 'cancel_order', 'validate_coupon', 'get_order_public',
      'admin_stats', 'release_unpaid_orders', 'is_admin', 'handle_new_user')
  loop
    execute 'drop function ' || r.f || ' cascade';
  end loop;
end $$;

do $$
begin
  if exists (select 1 from pg_tables t cross join (values ('anon'), ('authenticated')) as x(role)
             where t.schemaname = 'public'
               and has_table_privilege(x.role, format('public.%I', t.tablename), 'select, insert, update, delete')) then
    raise exception 'Check failed: browsers can still reach a table';
  end if;
end $$;

commit;
