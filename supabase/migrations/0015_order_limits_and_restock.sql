-- 0015_order_limits_and_restock.sql
--
-- Stops fake orders from emptying the shop, and gives stock back when an order is
-- cancelled.
--
-- Since 0013 an order takes its stock at once, with nobody confirming it. The function
-- was callable by anyone holding the public anon key, and one order could hold 50 lines
-- of 99 units, so two requests were enough to sell out every product.
--
--   1. place_cod_order() is what the website calls now. It wants a secret only the
--      website's server knows, applies the limits below, then hands over to
--      create_cod_order(), whose prices, delivery fee and stock handling are unchanged.
--   2. Cancelling an order returns its stock; un-cancelling takes it again.
--
-- Safe to run while the previous version of the website is live: create_cod_order() keeps
-- working for it. 0016 closes that door, and must wait until the new version is deployed.
--
-- After running this, copy the secret to the website's server (Vercel → Environment
-- Variables → ORDER_SERVER_SECRET, never with a NEXT_PUBLIC_ name):
--   select decrypted_secret from vault.decrypted_secrets where name = 'order_server_secret';
--
-- Rollback (deploy the previous version of the website first):
--   drop trigger if exists orders_cancel_stock on public.orders;
--   drop function if exists public.sync_stock_on_cancel();
--   drop function if exists public.place_cod_order(text, text, text, text, text, text, text, text, text, jsonb, text);
--   drop table if exists public.order_attempts;
--   alter table public.orders drop column if exists stock_taken;
--   delete from vault.secrets where name = 'order_server_secret';

-- ── 1. The secret ──
select vault.create_secret(
         replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''),
         'order_server_secret'
       )
 where not exists (select 1 from vault.secrets where name = 'order_server_secret');

-- ── 2. Who ordered recently ──
-- client_key is a keyed hash of the network address, made by the website: the address
-- itself is never stored. Rows are removed after a day. No policies: the API can't read it.
create table if not exists public.order_attempts (
  id         bigint generated always as identity primary key,
  client_key text        not null,
  created_at timestamptz not null default now()
);
create index if not exists order_attempts_client_idx on public.order_attempts (client_key, created_at);
alter table public.order_attempts enable row level security;
revoke all on public.order_attempts from public, anon, authenticated;

create index if not exists orders_phone_created_idx on public.orders (phone, created_at);

-- ── 3. The function the website calls ──
create or replace function public.place_cod_order(
  p_server_secret text,
  p_client_key    text,
  p_customer_name text,
  p_phone         text,
  p_address       text,
  p_city          text,
  p_email         text default null,
  p_postal_code   text default null,
  p_notes         text default null,
  p_items         jsonb default '[]'::jsonb,
  p_governorate   text default null
)
returns text
language plpgsql
security definer          -- customers can neither read Vault nor write orders
set search_path to ''
as $function$
declare
  v_max_per_item     constant integer := 10;  -- mirrors MAX_QTY in lib/cart-store.ts
  v_max_units        constant integer := 20;  -- one order, all items together
  v_max_phone_day    constant integer := 3;
  -- Looser than the phone limit: mobile networks put many customers behind one address.
  v_max_client_hour  constant integer := 5;
  v_max_client_day   constant integer := 10;
  v_number text;
begin
  if not exists (
    select 1 from vault.decrypted_secrets
     where name = 'order_server_secret' and decrypted_secret = p_server_secret
  ) then
    raise exception 'ORDER_FORBIDDEN' using errcode = '42501';
  end if;

  if coalesce(p_client_key, '') = '' then
    raise exception 'Missing client key';
  end if;

  if p_items is null or jsonb_typeof(p_items) <> 'array' then
    raise exception 'Order must contain at least one item';
  end if;

  -- Per variant, not per line: the same item on several lines counts together.
  if exists (
       select 1 from jsonb_array_elements(p_items) e
        group by (e ->> 'variant_id')::uuid
       having sum(coalesce((e ->> 'qty')::integer, 1)) > v_max_per_item
     )
     or (select coalesce(sum(coalesce((e ->> 'qty')::integer, 1)), 0)
           from jsonb_array_elements(p_items) e) > v_max_units
  then
    raise exception 'ORDER_TOO_LARGE';
  end if;

  -- One at a time per client and per phone, or parallel requests would all count the
  -- orders before any of them is saved. Always client first, so two can't deadlock.
  perform pg_catalog.pg_advisory_xact_lock(1501, pg_catalog.hashtext(p_client_key));
  perform pg_catalog.pg_advisory_xact_lock(1502, pg_catalog.hashtext(p_phone));

  if (select count(*) from public.order_attempts
       where client_key = p_client_key and created_at > now() - interval '1 hour') >= v_max_client_hour
     or (select count(*) from public.order_attempts
          where client_key = p_client_key and created_at > now() - interval '1 day') >= v_max_client_day
     -- Cancelled ones don't count, so the store can cancel an order and have it placed again.
     or (select count(*) from public.orders
          where phone = p_phone and status <> 'cancelled'
            and created_at > now() - interval '1 day') >= v_max_phone_day
  then
    raise exception 'ORDER_LIMIT';
  end if;

  v_number := public.create_cod_order(
    p_customer_name => p_customer_name,
    p_phone         => p_phone,
    p_address       => p_address,
    p_city          => p_city,
    p_email         => p_email,
    p_postal_code   => p_postal_code,
    p_notes         => p_notes,
    p_items         => p_items,
    p_governorate   => p_governorate
  );

  -- Reached only when the order went through: a refused one is not counted.
  delete from public.order_attempts where created_at < now() - interval '1 day';
  insert into public.order_attempts (client_key) values (p_client_key);

  return v_number;
end;
$function$;

revoke execute on function public.place_cod_order(text, text, text, text, text, text, text, text, text, jsonb, text) from public;
grant  execute on function public.place_cod_order(text, text, text, text, text, text, text, text, text, jsonb, text) to anon, authenticated;

-- ── 4. Cancelling gives the stock back ──
-- true  = this order holds stock
-- false = it was cancelled and the stock went back
-- null  = placed before 0013 started taking stock, so there is nothing to give back
do $$
begin
  if not exists (
    select 1 from information_schema.columns
     where table_schema = 'public' and table_name = 'orders' and column_name = 'stock_taken'
  ) then
    alter table public.orders add column stock_taken boolean;
    -- When 0013 was applied to the live database.
    update public.orders set stock_taken = true
     where created_at >= timestamptz '2026-12-15 21:10:41+00' and status <> 'cancelled';
    alter table public.orders alter column stock_taken set default true;
  end if;
end;
$$;

comment on column public.orders.stock_taken is
  'true = holds stock, false = cancelled and returned, null = placed before stock was tracked.';

create or replace function public.sync_stock_on_cancel()
returns trigger
language plpgsql              -- runs as the admin changing the status: their own rights are enough
set search_path to ''
as $function$
declare
  v_sign  integer;
  v_short text;
begin
  if new.status = 'cancelled' and old.status <> 'cancelled' and old.stock_taken then
    v_sign := 1;
    new.stock_taken := false;
  elsif old.status = 'cancelled' and new.status <> 'cancelled' and old.stock_taken = false then
    v_sign := -1;
    new.stock_taken := true;
  else
    return new;
  end if;

  -- Matched by id, or by SKU when the id is gone: saving a product in the dashboard
  -- recreates its variants. Locked in id order, like create_cod_order().
  perform 1 from public.variants v
    where exists (select 1 from public.order_items i
                   where i.order_id = new.id
                     and (i.variant_id = v.id or (i.variant_id is null and i.sku_code = v.sku_code)))
    order by v.id
      for update;

  if v_sign = -1 then
    select v.sku_code into v_short
      from public.variants v
      join public.order_items i
        on i.variant_id = v.id or (i.variant_id is null and i.sku_code = v.sku_code)
     where i.order_id = new.id
     group by v.id, v.sku_code, v.stock_quantity
    having v.stock_quantity < sum(i.qty)
     limit 1;
    if found then
      raise exception 'Insufficient stock for %', v_short;
    end if;
  end if;

  update public.variants v
     set stock_quantity = v.stock_quantity + v_sign * agg.qty
    from (
      select v2.id, sum(i.qty)::integer as qty
        from public.order_items i
        join public.variants v2
          on i.variant_id = v2.id or (i.variant_id is null and i.sku_code = v2.sku_code)
       where i.order_id = new.id
       group by v2.id
    ) agg
   where v.id = agg.id;

  return new;
end;
$function$;

revoke execute on function public.sync_stock_on_cancel() from public, anon, authenticated;

drop trigger if exists orders_cancel_stock on public.orders;
create trigger orders_cancel_stock
  before update of status on public.orders
  for each row execute function public.sync_stock_on_cancel();
