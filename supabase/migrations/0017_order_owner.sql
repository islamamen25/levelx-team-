-- 0017_order_owner.sql
--
-- Gives every order an owner, so a signed-in customer can see their own orders
-- (/[locale]/orders) and nobody else's.
--
--   1. orders.user_id: null for guest orders and for every order placed before this.
--      Deleting an account keeps its orders, without the owner.
--   2. create_cod_order() fills it from auth.uid(). Same 9 parameters, and
--      place_cod_order() is untouched: it runs in the same session, so auth.uid() is still
--      the customer in here. There is no parameter to forge.
--   3. Customers get SELECT on their own orders and those orders' items. No insert, update
--      or delete policy: they can't change an order, or hand one over. The admin policies
--      stay as they are, and anon still has none.
--
-- Old orders are NOT linked to accounts by email or phone: checkout lets anyone type
-- anyone's, so a match proves nothing.
--
-- Run this BEFORE deploying the code that has the page. The version of the site before it
-- works with this unchanged.
--
-- Rollback (deploy the older site first). Keep the column: dropping it loses who owns what.
--   drop policy if exists order_items_select_own on public.order_items;
--   drop policy if exists orders_select_own on public.orders;
--   then re-run 0013_cod_order_decrement_stock.sql.

-- The function below is replaced whole. Stop if the one in this database is not the one it
-- was written from (0013), or a change made there by hand would be lost. Comments and
-- spaces don't count. The second value is the function below, so this file can be re-run.
do $guard$
declare
  v_found text;
begin
  select md5(regexp_replace(regexp_replace(prosrc, '--[^\n]*', '', 'g'), '\s+', '', 'g'))
    into v_found
    from pg_catalog.pg_proc
   where oid = to_regprocedure(
     'public.create_cod_order(text,text,text,text,text,text,text,jsonb,text)');

  if v_found is null or v_found not in (
    '97a756d63f7bfce3a39f97193ad2bf6c',
    '43bb585a44a00bf068d840949e49d600'
  ) then
    raise exception 'create_cod_order() is not the version from 0013 (%): compare before replacing it',
      coalesce(v_found, 'missing');
  end if;
end;
$guard$;

-- 1. The owner ---------------------------------------------------------------

alter table public.orders
  add column if not exists user_id uuid references auth.users (id) on delete set null;

comment on column public.orders.user_id is
  'Account that placed the order, from auth.uid(). Null: guest, deleted account, or placed before 0017.';

create index if not exists orders_user_id_created_idx
  on public.orders (user_id, created_at desc);

-- 2. Set on the server -------------------------------------------------------
-- The body of 0013 with user_id added to the insert. Nothing else differs.

create or replace function public.create_cod_order(
  p_customer_name text,
  p_phone text,
  p_address text,
  p_city text,
  p_email text default null::text,
  p_postal_code text default null::text,
  p_notes text default null::text,
  p_items jsonb default '[]'::jsonb,
  p_governorate text default null::text
)
returns text
language plpgsql
security definer
set search_path to ''
as $function$
declare
  v_max_qty   constant integer := 99;   -- mirrors app/api/orders/route.ts
  v_max_items constant integer := 50;   -- mirrors app/api/orders/route.ts
  v_order_id  uuid;
  v_number    text;
  v_subtotal  numeric(12,2) := 0;
  v_vat       numeric(12,2) := 0;        -- VAT is folded into product prices now
  v_shipping  numeric(12,2) := 0;
  v_total     numeric(12,2);
  v_item      jsonb;
  v_qty       integer;
  v_price     numeric(12,2);
  v_pid       uuid;
  v_pname     text;
  v_sku       text;
  v_vid       uuid;
  v_want      integer;
  v_stock     integer;
  v_delivery  jsonb;
  v_mode      text;
  v_free_over numeric;
  v_gov_fee   numeric;
begin
  if p_items is null or jsonb_array_length(p_items) = 0 then
    raise exception 'Order must contain at least one item';
  end if;

  if jsonb_array_length(p_items) > v_max_items then
    raise exception 'Order cannot contain more than % lines', v_max_items;
  end if;

  if btrim(coalesce(p_customer_name, '')) = ''
     or btrim(coalesce(p_phone,   '')) = ''
     or btrim(coalesce(p_address, '')) = ''
     or btrim(coalesce(p_city,    '')) = '' then
    raise exception 'Missing required customer details';
  end if;

  if exists (
    select 1
      from jsonb_array_elements(p_items) e
     where coalesce((e ->> 'qty')::integer, 1) not between 1 and v_max_qty
  ) then
    raise exception 'Quantity per item must be between 1 and %', v_max_qty;
  end if;

  -- ── Stock: lock, check, take ──
  -- Lock first, in id order. The check below is a separate statement on purpose: it
  -- has to read the quantities as they are AFTER any order we waited for committed.
  perform 1
     from public.variants v
    where v.id in (
      select (e ->> 'variant_id')::uuid from jsonb_array_elements(p_items) e
    )
    order by v.id
      for update;

  -- On the TOTAL requested per variant: two lines of one variant can each pass
  -- individually while together exceeding stock.
  select v.id, v.sku_code, agg.want, v.stock_quantity
    into v_vid, v_sku, v_want, v_stock
    from (
      select (e ->> 'variant_id')::uuid            as vid,
             sum(coalesce((e ->> 'qty')::integer, 1)) as want
        from jsonb_array_elements(p_items) e
       group by 1
    ) agg
    join public.variants v on v.id = agg.vid
   where v.stock_quantity < agg.want
   order by v.id
   limit 1;

  if found then
    raise exception 'Insufficient stock for %: % requested, % available',
      v_sku, v_want, v_stock
      using detail = jsonb_build_object('variant_id', v_vid, 'available', v_stock)::text;
  end if;

  update public.variants v
     set stock_quantity = v.stock_quantity - agg.want
    from (
      select (e ->> 'variant_id')::uuid            as vid,
             sum(coalesce((e ->> 'qty')::integer, 1)) as want
        from jsonb_array_elements(p_items) e
       group by 1
    ) agg
   where v.id = agg.vid;

  v_number := 'LX-' || to_char(now(), 'YYMMDD') || '-'
              || lpad(nextval('public.order_number_seq')::text, 4, '0');

  insert into public.orders (
    order_number, customer_name, email, phone,
    address, city, postal_code, notes, governorate,
    payment_method, status, subtotal, vat, shipping, total, user_id
  ) values (
    v_number, p_customer_name, nullif(btrim(coalesce(p_email,'')), ''), p_phone,
    p_address, p_city, nullif(btrim(coalesce(p_postal_code,'')), ''),
    nullif(btrim(coalesce(p_notes,'')), ''),
    nullif(btrim(coalesce(p_governorate,'')), ''),
    'cod', 'pending', 0, 0, 0, 0,
    -- The owner is the signed-in customer making the call, never a parameter. Read through
    -- auth.users because a deleted account's token still works until it expires: that
    -- order goes in as a guest's instead of failing on the foreign key.
    (select u.id from auth.users u where u.id = auth.uid())
  )
  returning id into v_order_id;

  for v_item in select * from jsonb_array_elements(p_items)
  loop
    v_qty := coalesce((v_item ->> 'qty')::integer, 1);

    select v.product_id,
           coalesce(v.sale_price, v.price),
           v.sku_code,
           p.name
      into v_pid, v_price, v_sku, v_pname
      from public.variants v
      join public.products p on p.id = v.product_id
     where v.id = (v_item ->> 'variant_id')::uuid
       and p.is_active;

    if not found then
      raise exception 'Variant % is unavailable', v_item ->> 'variant_id';
    end if;

    insert into public.order_items (
      order_id, product_id, variant_id, product_name, sku_code, price, qty
    ) values (
      v_order_id, v_pid, (v_item ->> 'variant_id')::uuid, v_pname, v_sku, v_price, v_qty
    );

    v_subtotal := v_subtotal + (v_price * v_qty);
  end loop;

  -- ── Delivery fee — authoritative, from the store's own settings ──
  --   free               -> 0
  --   threshold, over X   -> 0   (the free line beats any per-governorate price)
  --   otherwise           -> the governorate's own fee if listed, else the base fee
  select delivery into v_delivery from public.store_configuration where id = 1;
  v_mode := coalesce(v_delivery ->> 'mode', 'free');

  if v_mode = 'free' then
    v_shipping := 0;
  else
    v_free_over := coalesce((v_delivery ->> 'free_over')::numeric, 0);
    if v_mode = 'threshold' and v_free_over > 0 and v_subtotal >= v_free_over then
      v_shipping := 0;
    else
      select (g ->> 'fee')::numeric
        into v_gov_fee
        from jsonb_array_elements(coalesce(v_delivery -> 'governorates', '[]'::jsonb)) g
       where g ->> 'name' = p_governorate
       limit 1;
      v_shipping := greatest(0, coalesce(v_gov_fee, (v_delivery ->> 'fee')::numeric, 0));
    end if;
  end if;

  v_total := v_subtotal + v_vat + v_shipping;

  update public.orders
     set subtotal = v_subtotal, vat = v_vat, shipping = v_shipping, total = v_total
   where id = v_order_id;

  return v_number;
end;
$function$;

-- CREATE OR REPLACE keeps the grants. Repeated so that this file alone can't leave it open.
revoke execute on function public.create_cod_order(text, text, text, text, text, text, text, jsonb, text)
  from public, anon, authenticated;

-- 3. Read your own -----------------------------------------------------------

drop policy if exists orders_select_own on public.orders;
create policy orders_select_own on public.orders
  for select to authenticated
  using (user_id = (select auth.uid()));

drop policy if exists order_items_select_own on public.order_items;
create policy order_items_select_own on public.order_items
  for select to authenticated
  using (
    exists (
      select 1 from public.orders o
       where o.id = order_items.order_id
         and o.user_id = (select auth.uid())
    )
  );
