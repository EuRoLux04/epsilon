-- ============================================================
-- BLEACH v8 — миграция 004 (безопасная и идемпотентная)
-- НЕ удаляет таблицы и данные. Можно запускать повторно.
--
-- Что делает:
--   1. Таблица персональных настроек epsilon_preferences (тема, аватар)
--      с доступом только к своим строкам.
--   2. RPC смены собственного ника epsilon_update_nick(p_nick).
--   3. Заявки: статус «review» (На рассмотрении), защита от повторной
--      активной заявки, вставка только от своего имени и с согласием.
--   4. Блокировка аккаунтов: колонка is_blocked, RPC epsilon_set_blocked.
--   5. RPC epsilon_admin_list_users для панели управления (email,
--      подтверждение почты, блокировка, последний вход) — только staff.
--   6. Журнал действий: только добавление и чтение (append-only).
--
-- Запуск: Supabase → SQL Editor → вставить файл → Run.
-- ============================================================

-- ------------------------------------------------------------
-- 1. Персональные настройки пользователя (тема, аватар)
-- ------------------------------------------------------------
create table if not exists public.epsilon_preferences (
  user_id uuid primary key references auth.users(id) on delete cascade,
  theme text,
  avatar_url text,
  updated_at timestamptz not null default now(),
  constraint epsilon_preferences_theme_len
    check (theme is null or char_length(theme) between 1 and 40)
);

alter table public.epsilon_preferences
  add column if not exists theme text,
  add column if not exists avatar_url text,
  add column if not exists updated_at timestamptz not null default now();

alter table public.epsilon_preferences enable row level security;

drop policy if exists epsilon_preferences_select_own on public.epsilon_preferences;
create policy epsilon_preferences_select_own on public.epsilon_preferences
  for select to authenticated using ((select auth.uid()) = user_id);

drop policy if exists epsilon_preferences_insert_own on public.epsilon_preferences;
create policy epsilon_preferences_insert_own on public.epsilon_preferences
  for insert to authenticated with check ((select auth.uid()) = user_id);

drop policy if exists epsilon_preferences_update_own on public.epsilon_preferences;
create policy epsilon_preferences_update_own on public.epsilon_preferences
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists epsilon_preferences_delete_own on public.epsilon_preferences;
create policy epsilon_preferences_delete_own on public.epsilon_preferences
  for delete to authenticated using ((select auth.uid()) = user_id);

revoke all on public.epsilon_preferences from anon;
grant select, insert, update, delete on public.epsilon_preferences to authenticated;

-- ------------------------------------------------------------
-- 2. Смена собственного ника
-- ------------------------------------------------------------
create or replace function public.epsilon_update_nick(p_nick text)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_nick text;
  v_uid uuid := auth.uid();
  v_taken uuid;
begin
  if v_uid is null then
    raise exception 'Войдите в аккаунт.';
  end if;

  v_nick := btrim(coalesce(p_nick, ''));

  if v_nick !~ '^[A-Za-z0-9_]{3,16}$' then
    raise exception 'Ник: 3–16 символов, латиница, цифры и «_».';
  end if;

  select id into v_taken
    from public.epsilon_profiles
   where lower(nick) = lower(v_nick)
     and id <> v_uid
   limit 1;

  if v_taken is not null then
    raise exception 'Этот ник уже занят другим игроком.';
  end if;

  update public.epsilon_profiles
     set nick = v_nick
   where id = v_uid;

  if not found then
    raise exception 'Профиль не найден.';
  end if;
end;
$$;

revoke all on function public.epsilon_update_nick(text) from public;
grant execute on function public.epsilon_update_nick(text) to authenticated;

-- ------------------------------------------------------------
-- 3. Заявки: статус «На рассмотрении», защита от дублей
-- ------------------------------------------------------------
alter table public.epsilon_applications drop constraint if exists epsilon_applications_status_check;
alter table public.epsilon_applications
  add constraint epsilon_applications_status_check
  check (status in ('new', 'review', 'accepted', 'declined'));

-- Подтверждение email (для RLS-проверок; читает auth.users под definer-правами)
create or replace function public.epsilon_email_confirmed()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(
    (select u.email_confirmed_at is not null from auth.users u where u.id = auth.uid()),
    false
  );
$$;

revoke all on function public.epsilon_email_confirmed() from public;
grant execute on function public.epsilon_email_confirmed() to authenticated;

-- Вставка заявки: только от своего аккаунта, с согласием,
-- подтверждённой почтой и без блокировки.
drop policy if exists epsilon_applications_insert on public.epsilon_applications;
create policy epsilon_applications_insert on public.epsilon_applications
  for insert to authenticated
  with check (
    user_id = auth.uid()
    and consent = true
    and public.epsilon_email_confirmed()
    and coalesce((select not p.is_blocked from public.epsilon_profiles p where p.id = auth.uid()), true)
  );

-- Одна активная заявка на пользователя (new / review / accepted).
-- Создаём только если в данных ещё нет дублей; иначе выводим предупреждение.
do $$
declare
  v_dupes int;
begin
  select count(*) into v_dupes from (
    select user_id
      from public.epsilon_applications
     where user_id is not null
       and status in ('new', 'review', 'accepted')
     group by user_id
    having count(*) > 1
  ) d;

  if v_dupes = 0 then
    execute 'create unique index if not exists epsilon_applications_one_active_idx
               on public.epsilon_applications (user_id)
               where user_id is not null and status in (''new'', ''review'', ''accepted'')';
    raise notice 'epsilon_applications_one_active_idx: OK';
  else
    raise notice 'epsilon_applications_one_active_idx НЕ создан: найдено пользователей с несколькими активными заявками: %. Удалите/отклоните лишние заявки и запустите миграцию повторно.', v_dupes;
  end if;
end;
$$;

-- ------------------------------------------------------------
-- 4. Блокировка аккаунтов
-- ------------------------------------------------------------
alter table public.epsilon_profiles
  add column if not exists is_blocked boolean not null default false;

create or replace function public.epsilon_set_blocked(target uuid, blocked boolean)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_actor_role text;
  v_target_role text;
begin
  v_actor_role := public.epsilon_role();

  if v_actor_role is null or v_actor_role not in ('head', 'deputy', 'developer') then
    raise exception 'Недостаточно прав.';
  end if;

  if target = auth.uid() then
    raise exception 'Нельзя заблокировать собственный аккаунт.';
  end if;

  select role into v_target_role from public.epsilon_profiles where id = target;
  if v_target_role is null then
    raise exception 'Пользователь не найден.';
  end if;

  if v_actor_role = 'deputy' and v_target_role in ('head', 'deputy', 'developer') then
    raise exception 'Недостаточно прав для блокировки этого пользователя.';
  end if;

  update public.epsilon_profiles
     set is_blocked = coalesce(blocked, false)
   where id = target;
end;
$$;

revoke all on function public.epsilon_set_blocked(uuid, boolean) from public;
grant execute on function public.epsilon_set_blocked(uuid, boolean) to authenticated;

-- ------------------------------------------------------------
-- 5. Список пользователей для панели управления (только staff)
-- ------------------------------------------------------------
create or replace function public.epsilon_admin_list_users()
returns table (
  id uuid,
  nick text,
  role text,
  created_at timestamptz,
  email text,
  email_confirmed boolean,
  is_blocked boolean,
  last_sign_in_at timestamptz
)
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if not public.epsilon_is_staff() then
    raise exception 'Недостаточно прав.';
  end if;

  return query
    select p.id,
           p.nick,
           p.role,
           p.created_at,
           u.email::text,
           (u.email_confirmed_at is not null) as email_confirmed,
           coalesce(p.is_blocked, false) as is_blocked,
           u.last_sign_in_at
      from public.epsilon_profiles p
      left join auth.users u on u.id = p.id
     order by p.created_at asc;
end;
$$;

revoke all on function public.epsilon_admin_list_users() from public;
grant execute on function public.epsilon_admin_list_users() to authenticated;

-- ------------------------------------------------------------
-- 6. Журнал действий: только добавление и чтение
-- ------------------------------------------------------------
drop policy if exists epsilon_journal_write on public.epsilon_journal;
drop policy if exists epsilon_journal_insert on public.epsilon_journal;
create policy epsilon_journal_insert on public.epsilon_journal
  for insert to authenticated with check (public.epsilon_is_staff());

drop policy if exists epsilon_journal_select on public.epsilon_journal;
create policy epsilon_journal_select on public.epsilon_journal
  for select to authenticated using (public.epsilon_is_staff());

create or replace function public.epsilon_journal_immutable()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  raise exception 'Журнал действий неизменяем: изменение и удаление записей запрещены.';
end;
$$;

drop trigger if exists epsilon_journal_immutable_trg on public.epsilon_journal;
create trigger epsilon_journal_immutable_trg
  before update or delete on public.epsilon_journal
  for each row execute function public.epsilon_journal_immutable();

-- ------------------------------------------------------------
-- Готово. Проверка:
--   select * from public.epsilon_preferences limit 1;
--   select * from public.epsilon_admin_list_users() limit 5;  -- под staff-аккаунтом
-- ------------------------------------------------------------
