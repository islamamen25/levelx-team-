-- 0018_newsletter_subscribers.sql
--
-- Keeps the emails typed in the home page's sign-up form, which saved nothing until now.
--
--   1. newsletter_subscribers: one row per email. Admins can read and delete; nobody else
--      can see it. No insert or update policy for anyone.
--   2. subscribe_newsletter(): the only way in. Like place_cod_order() (0015), it wants the
--      secret only the website's server knows, so the list can't be filled around the
--      website's own limits with the public key. It says nothing about whether the email was
--      already there, so it can't be used to find out who signed up.
--
-- Adds only. Nothing existing changes, and the current website works with it unchanged.
-- Run it BEFORE deploying the code that uses it.
--
-- Rollback (deploy the previous website first; this deletes the emails):
--   drop function if exists public.subscribe_newsletter(text, text, text);
--   drop table if exists public.newsletter_subscribers;

create table if not exists public.newsletter_subscribers (
  id         bigint generated always as identity primary key,
  email      text        not null unique
             check (email = lower(btrim(email)) and length(email) between 3 and 200),
  locale     text        not null check (locale in ('ar', 'en')),
  created_at timestamptz not null default now()
);

comment on table public.newsletter_subscribers is
  'Emails from the home page sign-up form. Being here is the consent to marketing emails; delete the row to unsubscribe.';

alter table public.newsletter_subscribers enable row level security;
revoke all on public.newsletter_subscribers from public, anon, authenticated;
grant select, delete on public.newsletter_subscribers to authenticated;

drop policy if exists newsletter_admin_select on public.newsletter_subscribers;
create policy newsletter_admin_select on public.newsletter_subscribers
  for select to authenticated using ((select public.is_admin()));

drop policy if exists newsletter_admin_delete on public.newsletter_subscribers;
create policy newsletter_admin_delete on public.newsletter_subscribers
  for delete to authenticated using ((select public.is_admin()));

create or replace function public.subscribe_newsletter(
  p_server_secret text,
  p_email         text,
  p_locale        text
)
returns void
language plpgsql
security definer          -- visitors can neither read Vault nor write the table
set search_path to ''
as $function$
begin
  if not exists (
    select 1 from vault.decrypted_secrets
     where name = 'order_server_secret' and decrypted_secret = p_server_secret
  ) then
    raise exception 'NEWSLETTER_FORBIDDEN' using errcode = '42501';
  end if;

  insert into public.newsletter_subscribers (email, locale)
  values (lower(btrim(p_email)), p_locale)
  on conflict (email) do nothing;
end;
$function$;

revoke execute on function public.subscribe_newsletter(text, text, text) from public;
grant  execute on function public.subscribe_newsletter(text, text, text) to anon, authenticated;
