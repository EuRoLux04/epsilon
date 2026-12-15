-- BLEACH rework migration (run in Supabase SQL Editor)
-- Safe/idempotent where possible. Does NOT drop tables/data.

-- 1) Roles: ensure developer/moderator values allowed (keeps legacy moderator rows)
alter table public.epsilon_profiles drop constraint if exists epsilon_profiles_role_check;
alter table public.epsilon_profiles add constraint epsilon_profiles_role_check
  check (role in ('head','deputy','developer','moderator','member'));

alter table public.epsilon_members drop constraint if exists epsilon_members_rank_check;
alter table public.epsilon_members add constraint epsilon_members_rank_check
  check (rank in ('head','deputy','developer','moderator','member'));

-- 2) Staff function includes developer
create or replace function public.epsilon_is_staff()
returns boolean
language sql stable security definer
set search_path = public
as $$
  select coalesce(
    (select role in ('head','deputy','developer')
       from public.epsilon_profiles where id = auth.uid()),
    false
  );
$$;

-- 3) Role assignment RPC (server-side authority)
create or replace function public.epsilon_set_role(target uuid, new_role text)
returns void
language plpgsql security definer
set search_path = public
as $$
declare
  actor_role text;
begin
  actor_role := public.epsilon_role();

  if actor_role is null then
    raise exception 'not authorized';
  end if;

  if new_role not in ('head', 'deputy', 'developer', 'moderator', 'member') then
    raise exception 'invalid role';
  end if;

  if target = auth.uid() then
    raise exception 'cannot change own role';
  end if;

  if actor_role in ('head', 'developer') then
    update public.epsilon_profiles set role = new_role where id = target;
  elsif actor_role = 'deputy' then
    if new_role in ('head', 'developer') then
      raise exception 'insufficient permissions';
    end if;
    update public.epsilon_profiles set role = new_role where id = target;
  elsif actor_role = 'moderator' then
    if new_role not in ('moderator', 'member') then
      raise exception 'insufficient permissions';
    end if;
    update public.epsilon_profiles set role = new_role where id = target;
  else
    raise exception 'not authorized';
  end if;
end;
$$;

revoke all on function public.epsilon_set_role(uuid, text) from public;
grant execute on function public.epsilon_set_role(uuid, text) to authenticated;

-- 4) Keep members rank guard aligned
create or replace function public.epsilon_guard_member_rank()
returns trigger
language plpgsql security definer
set search_path = public
as $$
declare
  actor_role text;
begin
  actor_role := public.epsilon_role();
  if actor_role = 'deputy' and new.rank in ('head', 'developer') then
    raise exception 'insufficient permissions';
  end if;
  if actor_role = 'moderator' and new.rank not in ('moderator', 'member') then
    raise exception 'insufficient permissions';
  end if;
  return new;
end;
$$;

-- 5) Profiles: allow user to read own profile; staff can read all (already)
drop policy if exists epsilon_profiles_select_own on public.epsilon_profiles;
create policy epsilon_profiles_select_own on public.epsilon_profiles
  for select to authenticated using (id = auth.uid() or public.epsilon_is_staff());

-- 6) Applications: allow users to read own applications (for personal cabinet)
drop policy if exists epsilon_applications_select_own on public.epsilon_applications;
create policy epsilon_applications_select_own on public.epsilon_applications
  for select to authenticated using (user_id = auth.uid() or public.epsilon_is_staff());

-- 7) Set trusted admin roles by nick/email (adjust as needed)
update public.epsilon_profiles set role = 'head' where lower(nick) = lower('kv1nsi');
update public.epsilon_profiles set role = 'deputy' where lower(nick) = lower('Alsu');
update public.epsilon_profiles set role = 'developer' where lower(nick) in (lower('EuRoLux_'), lower('EuRoLux-Dev'));

-- 8) Optional: normalize legacy moderator role
-- update public.epsilon_profiles set role = 'member' where role = 'moderator';
-- update public.epsilon_members set rank = 'member' where rank = 'moderator';
