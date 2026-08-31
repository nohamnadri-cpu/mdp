begin;

-- Increase the daily phrase space from 1,600 to 144,000 combinations while
-- keeping it easy to read aloud: two familiar words and a two-digit number.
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
    'OCEAN', 'MIMOSA', 'ARGENT', 'PRAIRIE', 'POMME', 'BONHEUR', 'BRUME', 'HORIZON',
    'JONQUILLE', 'CARAMEL', 'VIOLETTE', 'SEQUOIA', 'PERLE', 'GINGEMBRE', 'ROSERAIE', 'MARRON',
    'COTON', 'ACACIA', 'PAMPLEMOUSSE', 'AMBRE', 'ECUME', 'DOMINO', 'MERCURE', 'PASTEL',
    'BISCUIT', 'PETUNIA', 'MANGUE', 'TOURNESOL', 'GRANIT', 'CAPUCINE', 'PAPRIKA', 'ORCHIDEE'
  ];
  first_index integer;
  second_index integer;
  suffix integer;
begin
  first_index := (get_byte(extensions.gen_random_bytes(1), 0) % array_length(first_words, 1)) + 1;
  second_index := (get_byte(extensions.gen_random_bytes(1), 0) % array_length(second_words, 1)) + 1;
  suffix := (get_byte(extensions.gen_random_bytes(1), 0) % 90) + 10;

  return first_words[first_index] || ' ' || second_words[second_index] || ' ' || suffix::text;
end;
$$;

revoke all on function private.generate_daily_phrase() from public, anon, authenticated;

-- Persist failed invitation attempts so a signed-in account cannot brute-force
-- circle codes. This table is intentionally kept outside the exposed API schema.
create table private.invite_join_attempts (
  user_id uuid not null references auth.users(id) on delete cascade,
  attempted_at timestamptz not null default now()
);

create index invite_join_attempts_user_time_idx
on private.invite_join_attempts(user_id, attempted_at desc);

revoke all on table private.invite_join_attempts from public, anon, authenticated;
grant all on table private.invite_join_attempts to service_role;

drop function public.join_circle(text, public.member_role);

create function public.join_circle(
  p_invite_code text,
  p_role public.member_role default 'protected'
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := (select auth.uid());
  v_circle_id uuid;
  v_member_count integer;
  v_recent_attempts integer;
begin
  if v_user_id is null then
    raise exception 'Connexion requise.' using errcode = '42501';
  end if;

  if exists (select 1 from public.circle_members where user_id = v_user_id) then
    return jsonb_build_object('ok', false, 'error', 'Vous appartenez déjà à un cercle.');
  end if;

  delete from private.invite_join_attempts
  where attempted_at < now() - interval '1 day';

  select count(*) into v_recent_attempts
  from private.invite_join_attempts
  where user_id = v_user_id
    and attempted_at > now() - interval '15 minutes';

  if v_recent_attempts >= 8 then
    return jsonb_build_object(
      'ok', false,
      'error', 'Trop de tentatives. Réessayez dans 15 minutes.'
    );
  end if;

  insert into private.invite_join_attempts (user_id) values (v_user_id);

  select c.id into v_circle_id
  from public.circles c
  where c.invite_code = upper(trim(p_invite_code))
    and c.invite_expires_at > now()
  for update;

  if v_circle_id is null then
    return jsonb_build_object('ok', false, 'error', 'Ce code est invalide ou a expiré.');
  end if;

  select count(*) into v_member_count
  from public.circle_members cm
  where cm.circle_id = v_circle_id;

  if v_member_count >= 4 then
    return jsonb_build_object('ok', false, 'error', 'Ce cercle contient déjà 4 membres.');
  end if;

  insert into public.circle_members (circle_id, user_id, role)
  values (v_circle_id, v_user_id, p_role);

  delete from private.invite_join_attempts where user_id = v_user_id;
  perform public.ensure_today_password(v_circle_id);

  return jsonb_build_object('ok', true, 'circle_id', v_circle_id);
end;
$$;

revoke all on function public.join_circle(text, public.member_role) from public, anon;
grant execute on function public.join_circle(text, public.member_role) to authenticated;

create or replace function public.remove_circle_member(p_user_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := (select auth.uid());
  v_circle_id uuid;
begin
  select c.id into v_circle_id
  from public.circles c
  where c.owner_id = v_user_id;

  if v_circle_id is null then
    raise exception 'Seul le créateur du cercle peut retirer un membre.' using errcode = '42501';
  end if;

  if p_user_id = v_user_id then
    raise exception 'Utilisez la suppression du cercle pour quitter en tant que créateur.' using errcode = '22023';
  end if;

  delete from public.circle_members
  where circle_id = v_circle_id and user_id = p_user_id;

  if not found then
    raise exception 'Ce membre ne fait pas partie de votre cercle.' using errcode = '22023';
  end if;
end;
$$;

revoke all on function public.remove_circle_member(uuid) from public, anon;
grant execute on function public.remove_circle_member(uuid) to authenticated;

create or replace function public.leave_or_delete_circle()
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := (select auth.uid());
  v_circle_id uuid;
  v_owner_id uuid;
begin
  select cm.circle_id, c.owner_id into v_circle_id, v_owner_id
  from public.circle_members cm
  join public.circles c on c.id = cm.circle_id
  where cm.user_id = v_user_id;

  if v_circle_id is null then
    raise exception 'Vous ne faites partie d’aucun cercle.' using errcode = '22023';
  end if;

  if v_owner_id = v_user_id then
    delete from public.circles where id = v_circle_id;
    return 'deleted';
  end if;

  delete from public.circle_members
  where circle_id = v_circle_id and user_id = v_user_id;
  return 'left';
end;
$$;

revoke all on function public.leave_or_delete_circle() from public, anon;
grant execute on function public.leave_or_delete_circle() to authenticated;

-- Prevent the owner from bypassing the dedicated circle deletion flow by
-- deleting only their own membership through the Data API.
drop policy circle_members_delete_owner_or_self on public.circle_members;

create policy circle_members_delete_owner_or_self
on public.circle_members for delete
to authenticated
using (
  (
    private.is_circle_owner(circle_id)
    and user_id <> (select auth.uid())
  )
  or (
    user_id = (select auth.uid())
    and not private.is_circle_owner(circle_id)
  )
);

commit;
