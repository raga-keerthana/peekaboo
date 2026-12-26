-- OPTIONAL but recommended: deletes expired surprises + images every day at 03:17 UTC,
-- even when nobody is using the site. Run AFTER the function is deployed.
-- If the first two lines give an error, enable "pg_cron" and "pg_net" under Database -> Extensions, then run again.
create extension if not exists pg_cron;
create extension if not exists pg_net;

select cron.schedule(
  'peekaboo-cleanup', '17 3 * * *',
  $$ select net.http_post(
       url     := 'https://yqzcawjimiqegciawdzi.supabase.co/functions/v1/peekaboo',
       headers := jsonb_build_object('Content-Type', 'application/json', 'apikey', 'sb_publishable_CSV7VlZohd2Al9ZdRRy3fA_TDN3cY4X'),
       body    := '{"action":"cleanup"}'::jsonb
     ) $$
);
