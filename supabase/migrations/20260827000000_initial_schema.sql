begin;

create extension if not exists pgcrypto with schema extensions;

create schema if not exists private;
revoke all on schema private from public, anon;
grant usage on schema private to authenticated, service_role;

create type public.member_role as enum ('organizer', 'protected');

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null default 'Utilisateur' check (char_length(full_name) between 1 and 80),
  notifications_enabled boolean not null default false,
  notification_hour smallint not null default 8 check (notification_hour between 0 and 23),
  timezone text not null default 'Europe/Paris' check (char_length(timezone) between 3 and 64),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.circles (
  id uuid primary key default extensions.gen_random_uuid(),
  name text not null check (char_length(name) between 2 and 60),
  owner_id uuid not null references public.profiles(id) on delete cascade,
  invite_code text not null unique check (invite_code ~ '^[A-Z0-9]{8}$'),
  invite_expires_at timestamptz not null default (now() + interval '7 days'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.circle_members (
  circle_id uuid not null references public.circles(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  role public.member_role not null,
  joined_at timestamptz not null default now(),
  primary key (circle_id, user_id),
  unique (user_id)
);

create table public.daily_passwords (
  id uuid primary key default extensions.gen_random_uuid(),
  circle_id uuid not null references public.circles(id) on delete cascade,
  secret_date date not null,
  secret_phrase text not null check (char_length(secret_phrase) between 5 and 60),
  created_at timestamptz not null default now(),
  unique (circle_id, secret_date)
);

create table public.push_tokens (
  token text primary key check (char_length(token) between 20 and 255),
  user_id uuid not null references public.profiles(id) on delete cascade,
  platform text not null check (platform in ('ios', 'android')),
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.notification_deliveries (
  token text not null references public.push_tokens(token) on delete cascade,
  secret_date date not null,
  delivered_at timestamptz not null default now(),
  expo_ticket_id text,
  primary key (token, secret_date)
);

create index circle_members_circle_id_idx on public.circle_members(circle_id);
create index daily_passwords_circle_date_idx on public.daily_passwords(circle_id, secret_date desc);
create index push_tokens_user_active_idx on public.push_tokens(user_id) where active;

create or replace function private.touch_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

revoke all on function private.touch_updated_at() from public, anon, authenticated;

create trigger profiles_touch_updated_at
before update on public.profiles
for each row execute function private.touch_updated_at();

create trigger circles_touch_updated_at
before update on public.circles
for each row execute function private.touch_updated_at();

create trigger push_tokens_touch_updated_at
before update on public.push_tokens
for each row execute function private.touch_updated_at();

create or replace function private.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, full_name)
  values (
    new.id,
    coalesce(
      nullif(trim(new.raw_user_meta_data ->> 'full_name'), ''),
      nullif(split_part(coalesce(new.email, ''), '@', 1), ''),
      'Utilisateur'
    )
  )
  on conflict (id) do nothing;

  return new;
end;
$$;

revoke all on function private.handle_new_user() from public, anon, authenticated;

create trigger on_auth_user_created
after insert on auth.users
for each row execute function private.handle_new_user();

create or replace function private.is_circle_member(p_circle_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.circle_members cm
    where cm.circle_id = p_circle_id
      and cm.user_id = (select auth.uid())
  );
$$;

create or replace function private.is_circle_owner(p_circle_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.circles c
    where c.id = p_circle_id
      and c.owner_id = (select auth.uid())
  );
$$;

revoke all on function private.is_circle_member(uuid) from public, anon;
revoke all on function private.is_circle_owner(uuid) from public, anon;
grant execute on function private.is_circle_member(uuid) to authenticated;
grant execute on function private.is_circle_owner(uuid) to authenticated;

create or replace function private.generate_invite_code()
returns text
language sql
volatile
set search_path = ''
as $$
  select substr(replace(upper(extensions.gen_random_uuid()::text), '-', ''), 1, 8);
$$;

create or replace function private.generate_daily_phrase()
returns text
language plpgsql
volatile
set search_path = ''
as $$
declare
  first_words constant text[] := array[
    'TULIPE', 'PHARE', 'MISTRAL', 'CERISE', 'BAMBOU', 'RIVIERE', 'SOLEIL', 'PLUME',
    'JARDIN', 'VELOURS', 'ETOILE', 'MOULIN', 'LILAS', 'ROCHER', 'NUAGE', 'PRUNE',
    'FORET', 'PIVOINE', 'COQUILLE', 'MELON', 'PIANO', 'LUCIOLE', 'VANILLE', 'CHALET',
    'ORANGE', 'CANNELLE', 'PAPILLON', 'TERRASSE', 'LAVANDE', 'BATEAU', 'MARGUERITE', 'CACTUS',
    'CHATAIGNE', 'CASCADE', 'MENTHE', 'CERF', 'COLLINE', 'KIWI', 'LANTERNE', 'SAPHIR'
  ];
  second_words constant text[] := array[
    'AZUR', 'CITRON', 'MUSCADE', 'CORAIL', 'PRINTEMPS', 'RUBIS', 'SABLE', 'MATIN',
    'OCEAN', 'MIMOZA', 'ARGENT', 'PRAIRIE', 'POMME', 'BONHEUR', 'BRUME', 'HORIZON',
    'JONQUILLE', 'CARAMEL', 'VIOLETTE', 'SEQUOIA', 'PERLE', 'GINGEMBRE', 'ROSERAIE', 'MARRON',
    'COTON', 'ACACIA', 'PAMPLEMOUSSE', 'AMBRE', 'ECUME', 'DOMINO', 'MERCURE', 'PASTEL',
    'BISCUIT', 'PETUNIA', 'MANGUE', 'TOURNESOL', 'GRANIT', 'CAPUCINE', 'PAPRIKA', 'ORCHIDEE'
  ];
  first_index integer;
  second_index integer;
begin
  first_index := (get_byte(extensions.gen_random_bytes(1), 0) % array_length(first_words, 1)) + 1;
  second_index := (get_byte(extensions.gen_random_bytes(1), 0) % array_length(second_words, 1)) + 1;
  return first_words[first_index] || ' ' || second_words[second_index];
end;
$$;

revoke all on function private.generate_invite_code() from public, anon, authenticated;
revoke all on function private.generate_daily_phrase() from public, anon, authenticated;

create or replace function public.ensure_today_password(p_circle_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_timezone text;
  v_date date;
  v_password public.daily_passwords%rowtype;
begin
  if (select auth.uid()) is null or not private.is_circle_member(p_circle_id) then
    raise exception 'Accès refusé.' using errcode = '42501';
  end if;

  select p.timezone
    into strict v_timezone
  from public.circles c
  join public.profiles p on p.id = (select auth.uid())
  where c.id = p_circle_id;

  v_date := (now() at time zone v_timezone)::date;

  insert into public.daily_passwords (circle_id, secret_date, secret_phrase)
  values (p_circle_id, v_date, private.generate_daily_phrase())
  on conflict (circle_id, secret_date) do nothing;

  select dp.* into strict v_password
  from public.daily_passwords dp
  where dp.circle_id = p_circle_id and dp.secret_date = v_date;

  return jsonb_build_object(
    'secret_date', v_password.secret_date,
    'secret_phrase', v_password.secret_phrase
  );
end;
$$;

revoke all on function public.ensure_today_password(uuid) from public, anon;
grant execute on function public.ensure_today_password(uuid) to authenticated;

create or replace function public.ensure_daily_password_for_service(
  p_circle_id uuid,
  p_secret_date date
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_password public.daily_passwords%rowtype;
begin
  if p_secret_date < current_date - 2 or p_secret_date > current_date + 2 then
    raise exception 'Date hors fenêtre autorisée.' using errcode = '22023';
  end if;

  insert into public.daily_passwords (circle_id, secret_date, secret_phrase)
  values (p_circle_id, p_secret_date, private.generate_daily_phrase())
  on conflict (circle_id, secret_date) do nothing;

  select dp.* into strict v_password
  from public.daily_passwords dp
  where dp.circle_id = p_circle_id and dp.secret_date = p_secret_date;

  return jsonb_build_object(
    'secret_date', v_password.secret_date,
    'secret_phrase', v_password.secret_phrase
  );
end;
$$;

revoke all on function public.ensure_daily_password_for_service(uuid, date) from public, anon, authenticated;
grant execute on function public.ensure_daily_password_for_service(uuid, date) to service_role;

create or replace function public.create_circle(p_name text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := (select auth.uid());
  v_circle_id uuid;
  v_code text;
begin
  if v_user_id is null then
    raise exception 'Connexion requise.' using errcode = '42501';
  end if;
  if char_length(trim(p_name)) not between 2 and 60 then
    raise exception 'Le nom du cercle doit contenir entre 2 et 60 caractères.' using errcode = '22023';
  end if;
  if exists (select 1 from public.circle_members where user_id = v_user_id) then
    raise exception 'Vous appartenez déjà à un cercle.' using errcode = '23505';
  end if;

  loop
    v_code := private.generate_invite_code();
    exit when not exists (select 1 from public.circles where invite_code = v_code);
  end loop;

  insert into public.circles (name, owner_id, invite_code)
  values (trim(p_name), v_user_id, v_code)
  returning id into v_circle_id;

  insert into public.circle_members (circle_id, user_id, role)
  values (v_circle_id, v_user_id, 'organizer');

  perform public.ensure_today_password(v_circle_id);
  return v_circle_id;
end;
$$;

revoke all on function public.create_circle(text) from public, anon;
grant execute on function public.create_circle(text) to authenticated;

create or replace function public.join_circle(
  p_invite_code text,
  p_role public.member_role default 'protected'
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := (select auth.uid());
  v_circle_id uuid;
  v_member_count integer;
begin
  if v_user_id is null then
    raise exception 'Connexion requise.' using errcode = '42501';
  end if;
  if exists (select 1 from public.circle_members where user_id = v_user_id) then
    raise exception 'Vous appartenez déjà à un cercle.' using errcode = '23505';
  end if;

  select c.id into v_circle_id
  from public.circles c
  where c.invite_code = upper(trim(p_invite_code))
    and c.invite_expires_at > now()
  for update;

  if v_circle_id is null then
    raise exception 'Ce code est invalide ou a expiré.' using errcode = '22023';
  end if;

  select count(*) into v_member_count
  from public.circle_members cm
  where cm.circle_id = v_circle_id;

  if v_member_count >= 4 then
    raise exception 'Ce cercle contient déjà 4 membres.' using errcode = '22023';
  end if;

  insert into public.circle_members (circle_id, user_id, role)
  values (v_circle_id, v_user_id, p_role);

  perform public.ensure_today_password(v_circle_id);
  return v_circle_id;
end;
$$;

revoke all on function public.join_circle(text, public.member_role) from public, anon;
grant execute on function public.join_circle(text, public.member_role) to authenticated;

create or replace function public.refresh_invite_code()
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := (select auth.uid());
  v_circle_id uuid;
  v_code text;
begin
  select c.id into v_circle_id
  from public.circles c
  where c.owner_id = v_user_id
  for update;

  if v_circle_id is null then
    raise exception 'Seul le créateur du cercle peut renouveler ce code.' using errcode = '42501';
  end if;

  loop
    v_code := private.generate_invite_code();
    exit when not exists (select 1 from public.circles where invite_code = v_code);
  end loop;

  update public.circles
  set invite_code = v_code, invite_expires_at = now() + interval '7 days'
  where id = v_circle_id;

  return v_code;
end;
$$;

revoke all on function public.refresh_invite_code() from public, anon;
grant execute on function public.refresh_invite_code() to authenticated;

create or replace function public.get_app_snapshot()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := (select auth.uid());
  v_profile public.profiles%rowtype;
  v_circle public.circles%rowtype;
  v_role public.member_role;
  v_today jsonb;
  v_members jsonb := '[]'::jsonb;
begin
  if v_user_id is null then
    raise exception 'Connexion requise.' using errcode = '42501';
  end if;

  select p.* into strict v_profile
  from public.profiles p
  where p.id = v_user_id;

  select c.* into v_circle
  from public.circle_members cm
  join public.circles c on c.id = cm.circle_id
  where cm.user_id = v_user_id;

  select cm.role into v_role
  from public.circle_members cm
  where cm.user_id = v_user_id;

  if v_circle.id is not null then
    v_today := public.ensure_today_password(v_circle.id);

    select coalesce(
      jsonb_agg(
        jsonb_build_object(
          'id', p.id,
          'full_name', p.full_name,
          'role', cm.role,
          'joined_at', cm.joined_at
        ) order by cm.joined_at
      ),
      '[]'::jsonb
    ) into v_members
    from public.circle_members cm
    join public.profiles p on p.id = cm.user_id
    where cm.circle_id = v_circle.id;
  end if;

  return jsonb_build_object(
    'profile', jsonb_build_object(
      'id', v_profile.id,
      'full_name', v_profile.full_name,
      'notifications_enabled', v_profile.notifications_enabled,
      'notification_hour', v_profile.notification_hour,
      'timezone', v_profile.timezone
    ),
    'membership', case
      when v_circle.id is null then null
      else jsonb_build_object('role', v_role)
    end,
    'circle', case
      when v_circle.id is null then null
      else jsonb_build_object(
        'id', v_circle.id,
        'name', v_circle.name,
        'owner_id', v_circle.owner_id,
        'invite_code', v_circle.invite_code,
        'invite_expires_at', v_circle.invite_expires_at
      )
    end,
    'members', v_members,
    'today', v_today
  );
end;
$$;

revoke all on function public.get_app_snapshot() from public, anon;
grant execute on function public.get_app_snapshot() to authenticated;

alter table public.profiles enable row level security;
alter table public.circles enable row level security;
alter table public.circle_members enable row level security;
alter table public.daily_passwords enable row level security;
alter table public.push_tokens enable row level security;
alter table public.notification_deliveries enable row level security;

create policy profiles_select_self
on public.profiles for select
to authenticated
using ((select auth.uid()) = id);

create policy profiles_update_self
on public.profiles for update
to authenticated
using ((select auth.uid()) = id)
with check ((select auth.uid()) = id);

create policy circles_select_members
on public.circles for select
to authenticated
using (private.is_circle_member(id));

create policy circles_update_owner
on public.circles for update
to authenticated
using (private.is_circle_owner(id))
with check (owner_id = (select auth.uid()));

create policy circle_members_select_circle
on public.circle_members for select
to authenticated
using (private.is_circle_member(circle_id));

create policy circle_members_delete_owner_or_self
on public.circle_members for delete
to authenticated
using (private.is_circle_owner(circle_id) or user_id = (select auth.uid()));

create policy daily_passwords_select_members
on public.daily_passwords for select
to authenticated
using (private.is_circle_member(circle_id));

create policy push_tokens_select_self
on public.push_tokens for select
to authenticated
using (user_id = (select auth.uid()));

create policy push_tokens_insert_self
on public.push_tokens for insert
to authenticated
with check (user_id = (select auth.uid()));

create policy push_tokens_update_self
on public.push_tokens for update
to authenticated
using (user_id = (select auth.uid()))
with check (user_id = (select auth.uid()));

create policy push_tokens_delete_self
on public.push_tokens for delete
to authenticated
using (user_id = (select auth.uid()));

revoke all on table public.profiles from anon;
revoke all on table public.circles from anon;
revoke all on table public.circle_members from anon;
revoke all on table public.daily_passwords from anon;
revoke all on table public.push_tokens from anon;
revoke all on table public.notification_deliveries from anon, authenticated;

grant select, update on table public.profiles to authenticated;
grant select, update on table public.circles to authenticated;
grant select, delete on table public.circle_members to authenticated;
grant select on table public.daily_passwords to authenticated;
grant select, insert, update, delete on table public.push_tokens to authenticated;

grant all on table public.profiles to service_role;
grant all on table public.circles to service_role;
grant all on table public.circle_members to service_role;
grant all on table public.daily_passwords to service_role;
grant all on table public.push_tokens to service_role;
grant all on table public.notification_deliveries to service_role;

commit;
