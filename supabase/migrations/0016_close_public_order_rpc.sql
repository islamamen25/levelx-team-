-- 0016_close_public_order_rpc.sql
--
-- Run ONLY after the website version that calls place_cod_order() (0015) is live and a
-- test order has gone through. The version before it calls create_cod_order() directly
-- and could not take any order after this.
--
-- place_cod_order() still reaches it: it runs with its owner's rights.
--
-- Rollback:
--   grant execute on function public.create_cod_order(text, text, text, text, text, text, text, jsonb, text)
--     to anon, authenticated;

revoke execute on function public.create_cod_order(text, text, text, text, text, text, text, jsonb, text)
  from public, anon, authenticated;
