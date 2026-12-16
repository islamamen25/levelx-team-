-- 0014_new_order_alert.sql
--
-- Database webhook: every INSERT into orders calls the new-order-alert edge function,
-- which emails the store and the customer. Until now nothing left the database when an
-- order came in.
--
-- This is Supabase's documented way to write a webhook in a migration: a trigger that
-- calls pg_net, with the address and the secret read from Vault so neither is in git.
-- https://supabase.com/docs/guides/database/webhooks#from-a-migration
--
-- The secret is made below, inside Vault, and the edge function checks it by asking the
-- database: nobody has to see it or copy it. The address is different in every project, so
-- it is added once by hand (see supabase/functions/new-order-alert/README.md), and nothing
-- is sent before that.
--
-- An order must never fail because of its alert, so anything that goes wrong here is a
-- warning in the Postgres log and the order goes through.
--
-- Rollback:
--   drop trigger if exists new_order_alert on public.orders;
--   drop function if exists public.notify_new_order();
--   drop function if exists public.is_new_order_alert_secret(text);
--   delete from vault.secrets where name in ('new_order_alert_url', 'new_order_alert_secret');

create extension if not exists pg_net with schema extensions;

select vault.create_secret(
         replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''),
         'new_order_alert_secret'
       )
 where not exists (select 1 from vault.secrets where name = 'new_order_alert_secret');

create or replace function public.is_new_order_alert_secret(p_secret text)
returns boolean
language sql
stable
security definer          -- Vault is not readable through the API
set search_path to ''
as $function$
  select exists (
    select 1 from vault.decrypted_secrets
     where name = 'new_order_alert_secret' and decrypted_secret = p_secret
  );
$function$;

revoke execute on function public.is_new_order_alert_secret(text) from public, anon, authenticated;
grant  execute on function public.is_new_order_alert_secret(text) to service_role;

create or replace function public.notify_new_order()
returns trigger
language plpgsql
security definer          -- the customer placing the order cannot read Vault
set search_path to ''
as $function$
declare
  v_url    text;
  v_secret text;
begin
  select decrypted_secret into v_url
    from vault.decrypted_secrets where name = 'new_order_alert_url';
  select decrypted_secret into v_secret
    from vault.decrypted_secrets where name = 'new_order_alert_secret';

  if v_url is null or v_secret is null then
    raise warning 'new order alert not sent for %: Vault entries missing', new.order_number;
    return new;
  end if;

  -- The webhook payload shape, with only the id in `record`: pg_net stores the request in
  -- a table until it is sent, and the customer's details have no reason to be in it.
  -- pg_net sends after the transaction commits, so the order is complete by then.
  perform net.http_post(
    url     := v_url,
    body    := jsonb_build_object(
      'type', tg_op, 'table', tg_table_name, 'schema', tg_table_schema,
      'record', jsonb_build_object('id', new.id), 'old_record', null
    ),
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-webhook-secret', v_secret),
    timeout_milliseconds := 15000
  );
  return new;
exception when others then
  raise warning 'new order alert not sent for %: %', new.order_number, sqlerrm;
  return new;
end;
$function$;

revoke execute on function public.notify_new_order() from public, anon, authenticated;

drop trigger if exists new_order_alert on public.orders;
create trigger new_order_alert
  after insert on public.orders
  for each row execute function public.notify_new_order();
