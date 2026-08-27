-- À exécuter une seule fois après le déploiement de la fonction daily-password.
-- Remplacez les deux valeurs avant l'exécution et utilisez le même CRON_SECRET
-- dans les secrets de l'Edge Function.

create extension if not exists pg_cron with schema pg_catalog;
create extension if not exists pg_net with schema extensions;

select vault.create_secret(
  'https://YOUR_PROJECT_REF.supabase.co',
  'mdj_project_url'
);

select vault.create_secret(
  'REPLACE_WITH_A_LONG_RANDOM_SECRET',
  'mdj_cron_secret'
);

select cron.schedule(
  'le-mot-du-jour-hourly',
  '5 * * * *',
  $$
  select net.http_post(
    url := (
      select decrypted_secret
      from vault.decrypted_secrets
      where name = 'mdj_project_url'
    ) || '/functions/v1/daily-password',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'Authorization', 'Bearer ' || (
        select decrypted_secret
        from vault.decrypted_secrets
        where name = 'mdj_cron_secret'
      )
    ),
    body := '{}'::jsonb
  );
  $$
);
