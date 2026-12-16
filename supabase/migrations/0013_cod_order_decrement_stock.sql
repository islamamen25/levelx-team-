-- 0013_cod_order_decrement_stock.sql
--
-- create_cod_order() now takes the stock it sells.
--
-- Until now it CHECKED stock_quantity but never reduced it and took no lock, so the
-- same last unit could be ordered any number of times (see the note in 0005).
--
-- What changes, all inside the one transaction the function already runs in:
--   1. Every ordered variant row is locked with SELECT ... FOR UPDATE, in id order.
--      A second order for the same item waits here until the first one finishes.
--      The fixed order is what stops two multi-item orders from deadlocking.
--   2. Stock is checked after the lock, so the check sees what the first order left.
--   3. stock_quantity is reduced by the ordered quantity. Any later failure (an
--      inactive product, for example) rolls the whole thing back, stock included.
--
-- The shortage message keeps its "Insufficient stock for" start, which
-- app/api/orders/route.ts matches on, so the app that is live today works with this
-- function unchanged. New: the error's DETAIL carries {"variant_id", "available"} as
-- JSON, for the checkout to say which item ran short and how many are left.
--
-- Everything else is the body of 0007, unchanged: same 9 parameters, same prices,
-- same delivery fee, same totals. CREATE OR REPLACE keeps the existing grants.
--
-- NOT covered: cancelling an order does not put its stock back. Until that exists,
-- raise the quantity by hand in the dashboard (Catalog -> product -> Stock quantity).
--
-- Rollback: re-apply section 2 of 0007_delivery_and_no_vat.sql.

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
    payment_method, status, subtotal, vat, shipping, total
  ) values (
    v_number, p_customer_name, nullif(btrim(coalesce(p_email,'')), ''), p_phone,
    p_address, p_city, nullif(btrim(coalesce(p_postal_code,'')), ''),
    nullif(btrim(coalesce(p_notes,'')), ''),
    nullif(btrim(coalesce(p_governorate,'')), ''),
    'cod', 'pending', 0, 0, 0, 0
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
