-- ============================================================
-- BLEACH — база данных (Supabase / PostgreSQL)
-- Выполните этот файл один раз в Supabase → SQL Editor → Run.
-- ============================================================

create extension if not exists pgcrypto;

-- ------------------------------------------------------------
-- 1. Профили аккаунтов (регистрация обязательна)
-- ------------------------------------------------------------
create table if not exists public.epsilon_profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  nick text not null,
  role text not null default 'member'
    check (role in ('head', 'deputy', 'developer', 'moderator', 'member')),
  created_at timestamptz not null default now()
);

create unique index if not exists epsilon_profiles_nick_lower_key
  on public.epsilon_profiles (lower(nick));

alter table public.epsilon_profiles enable row level security;

-- ------------------------------------------------------------
-- 2. Служебные функции
-- ------------------------------------------------------------
create or replace function public.epsilon_role()
returns text
language sql stable security definer
set search_path = public
as $$
  select role from public.epsilon_profiles where id = auth.uid();
$$;

create or replace function public.epsilon_is_staff()
returns boolean
language sql stable security definer
set search_path = public
as $$
  select coalesce(
    (select role in ('head', 'deputy', 'developer')
       from public.epsilon_profiles where id = auth.uid()),
    false
  );
$$;

-- Автосоздание профиля при регистрации
create or replace function public.epsilon_handle_new_user()
returns trigger
language plpgsql security definer
set search_path = public
as $$
declare
  new_role text;
  base_nick text;
  final_nick text;
  n int := 0;
begin
  if not exists (select 1 from public.epsilon_profiles where role = 'head') then
    new_role := 'head';
  else
    new_role := 'member';
  end if;

  base_nick := coalesce(
    nullif(trim(new.raw_user_meta_data ->> 'nick'), ''),
    split_part(new.email, '@', 1),
    'player'
  );
  final_nick := left(base_nick, 32);

  loop
    exit when not exists (
      select 1 from public.epsilon_profiles where lower(nick) = lower(final_nick)
    );
    n := n + 1;
    final_nick := left(base_nick, greatest(1, 32 - length(n::text) - 1)) || '_' || n::text;
    if n > 999 then
      final_nick := left(base_nick, 20) || '_' || substr(replace(new.id::text, '-', ''), 1, 8);
      exit;
    end if;
  end loop;

  insert into public.epsilon_profiles (id, nick, role)
  values (new.id, final_nick, new_role)
  on conflict (id) do update set nick = excluded.nick;
  return new;
end;
$$;

drop trigger if exists epsilon_on_auth_user_created on auth.users;
create trigger epsilon_on_auth_user_created
  after insert on auth.users
  for each row execute function public.epsilon_handle_new_user();

-- Смена роли аккаунта с проверкой прав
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
    raise exception 'Нет доступа';
  end if;

  if new_role not in ('head', 'deputy', 'developer', 'moderator', 'member') then
    raise exception 'Неизвестная роль';
  end if;

  if target = auth.uid() then
    raise exception 'Нельзя изменить собственную роль';
  end if;

  if actor_role in ('head', 'developer') then
    update public.epsilon_profiles set role = new_role where id = target;
  elsif actor_role = 'deputy' then
    if new_role in ('head', 'developer') then
      raise exception 'Заместитель не может назначить главу';
    end if;
    update public.epsilon_profiles set role = new_role where id = target;
  elsif actor_role = 'moderator' then
    if new_role not in ('moderator', 'member') then
      raise exception 'Модератор может назначать только модератора или участника';
    end if;
    update public.epsilon_profiles set role = new_role where id = target;
  else
    raise exception 'Нет доступа';
  end if;
end;
$$;

revoke all on function public.epsilon_set_role(uuid, text) from public;
grant execute on function public.epsilon_set_role(uuid, text) to authenticated;

-- Защита от выдачи роли выше своих прав через таблицу состава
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
    raise exception 'Заместитель не может назначить главу';
  end if;

  if actor_role = 'moderator' and new.rank not in ('moderator', 'member') then
    raise exception 'Модератор может назначать только модератора или участника';
  end if;

  return new;
end;
$$;

-- ------------------------------------------------------------
-- 3. Таблицы данных клана
-- ------------------------------------------------------------
create table if not exists public.epsilon_clan (
  id int primary key default 1 check (id = 1),
  name text not null default 'BLEACH',
  server text not null default 'MagicWorld',
  founder text not null default 'EuRoLux_',
  motto text not null default 'ОДИН КЛАН. ОДНА ЦЕЛА. ОДНО ИМЯ.',
  goal text not null default 'Стать крупнейшим и сильнейшим кланом MagicWorld и вернуть первое место в рейтинге.',
  position text not null default 'Топ-3',
  level int not null default 12,
  exp bigint not null default 1843200,
  exp_to_next bigint not null default 420000,
  ranking int not null default 3,
  members_count int not null default 9,
  active_count int not null default 6,
  updated_at timestamptz not null default now()
);

create table if not exists public.epsilon_members (
  id text primary key,
  nick text not null,
  real_name text,
  rank text not null default 'member'
    check (rank in ('head', 'deputy', 'developer', 'moderator', 'member')),
  is_leader boolean not null default false,
  achievements text[] not null default '{}',
  note text,
  user_id uuid references public.epsilon_profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

drop trigger if exists epsilon_members_guard_rank on public.epsilon_members;
create trigger epsilon_members_guard_rank
  before insert or update of rank on public.epsilon_members
  for each row execute function public.epsilon_guard_member_rank();

create table if not exists public.epsilon_competitions (
  id text primary key,
  name text not null default 'Турнир EPSILON',
  place int not null,
  prize text,
  status text not null default 'current'
    check (status in ('current', 'pending', 'done')),
  result text,
  created_at timestamptz not null default now()
);

create table if not exists public.epsilon_news (
  id text primary key,
  type text not null default 'announcement'
    check (type in ('announcement', 'recruitment', 'result', 'roster', 'event')),
  date date not null default current_date,
  title text not null,
  text text not null,
  created_at timestamptz not null default now()
);

create table if not exists public.epsilon_applications (
  id text primary key,
  nick text not null,
  discord text not null,
  message text,
  age int,
  server text,
  pvp int,
  time text,
  why text,
  team text,
  info text,
  friends text,
  conflict text,
  consent boolean not null default false,
  status text not null default 'new'
    check (status in ('new', 'accepted', 'declined')),
  user_id uuid references public.epsilon_profiles(id) on delete set null default auth.uid(),
  created_at timestamptz not null default now()
);

alter table public.epsilon_applications
  add column if not exists age int,
  add column if not exists server text,
  add column if not exists pvp int,
  add column if not exists time text,
  add column if not exists why text,
  add column if not exists team text,
  add column if not exists info text,
  add column if not exists friends text,
  add column if not exists conflict text,
  add column if not exists consent boolean not null default false;

create table if not exists public.epsilon_achievements (
  id text primary key,
  name text not null,
  description text,
  created_at timestamptz not null default now()
);

create table if not exists public.epsilon_wipes (
  id text primary key,
  date date not null default current_date,
  reason text,
  left_count text,
  created_at timestamptz not null default now()
);

create table if not exists public.epsilon_diplomacy (
  id text primary key,
  clan text not null,
  status text,
  created_at timestamptz not null default now()
);

create table if not exists public.epsilon_honor (
  id text primary key,
  nick text,
  text text,
  created_at timestamptz not null default now()
);

create table if not exists public.epsilon_history (
  id text primary key,
  date date not null default current_date,
  level int not null default 0,
  exp bigint not null default 0,
  note text,
  created_at timestamptz not null default now()
);

create table if not exists public.epsilon_journal (
  id text primary key,
  time timestamptz not null default now(),
  action text not null,
  detail text,
  actor uuid references public.epsilon_profiles(id) on delete set null
);

-- Единое состояние сайта (общие данные клана, видимые всем)
create table if not exists public.epsilon_state (
  id int primary key default 1 check (id = 1),
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

-- ------------------------------------------------------------
-- 4. Политики доступа (RLS)
-- ------------------------------------------------------------
drop policy if exists epsilon_profiles_select on public.epsilon_profiles;
create policy epsilon_profiles_select on public.epsilon_profiles
  for select to authenticated using (true);

drop policy if exists epsilon_profiles_update_staff on public.epsilon_profiles;
-- Прямое изменение профилей запрещено: роли меняются только через функцию epsilon_set_role.

do $$
declare
  t text;
begin
  foreach t in array array[
    'epsilon_clan',
    'epsilon_members',
    'epsilon_competitions',
    'epsilon_news',
    'epsilon_achievements',
    'epsilon_wipes',
    'epsilon_diplomacy',
    'epsilon_honor',
    'epsilon_history'
  ] loop
    execute format('alter table public.%I enable row level security', t);

    execute format('drop policy if exists %I on public.%I', t || '_select', t);
    execute format(
      'create policy %I on public.%I for select to anon, authenticated using (true)',
      t || '_select', t
    );

    execute format('drop policy if exists %I on public.%I', t || '_write', t);
    execute format(
      'create policy %I on public.%I for all to authenticated using (public.epsilon_is_staff()) with check (public.epsilon_is_staff())',
      t || '_write', t
    );
  end loop;
end;
$$;

-- Общее состояние сайта: читают все, меняет только руководство
alter table public.epsilon_state enable row level security;
drop policy if exists epsilon_state_select on public.epsilon_state;
create policy epsilon_state_select on public.epsilon_state
  for select to anon, authenticated using (true);
drop policy if exists epsilon_state_write on public.epsilon_state;
create policy epsilon_state_write on public.epsilon_state
  for all to authenticated
  using (public.epsilon_is_staff())
  with check (public.epsilon_is_staff());

insert into public.epsilon_state (id) values (1)
on conflict (id) do nothing;

-- Заявки: видят и обрабатывают только руководство, отправляет авторизованный игрок
alter table public.epsilon_applications enable row level security;
drop policy if exists epsilon_applications_select on public.epsilon_applications;
create policy epsilon_applications_select on public.epsilon_applications
  for select to authenticated using (public.epsilon_is_staff());
drop policy if exists epsilon_applications_select_own on public.epsilon_applications;
create policy epsilon_applications_select_own on public.epsilon_applications
  for select to authenticated using (user_id = auth.uid());
drop policy if exists epsilon_applications_insert on public.epsilon_applications;
create policy epsilon_applications_insert on public.epsilon_applications
  for insert to authenticated with check (true);
drop policy if exists epsilon_applications_update on public.epsilon_applications;
create policy epsilon_applications_update on public.epsilon_applications
  for update to authenticated
  using (public.epsilon_is_staff())
  with check (public.epsilon_is_staff());
drop policy if exists epsilon_applications_delete on public.epsilon_applications;
create policy epsilon_applications_delete on public.epsilon_applications
  for delete to authenticated using (public.epsilon_is_staff());

-- Журнал виден и пишется только руководством
alter table public.epsilon_journal enable row level security;
drop policy if exists epsilon_journal_select on public.epsilon_journal;
create policy epsilon_journal_select on public.epsilon_journal
  for select to authenticated using (public.epsilon_is_staff());
drop policy if exists epsilon_journal_write on public.epsilon_journal;
create policy epsilon_journal_write on public.epsilon_journal
  for all to authenticated
  using (public.epsilon_is_staff())
  with check (public.epsilon_is_staff());

-- ------------------------------------------------------------
-- 5. Стартовые данные
-- ------------------------------------------------------------
insert into public.epsilon_clan (id) values (1)
on conflict (id) do nothing;

insert into public.epsilon_members (id, nick, real_name, rank, is_leader, achievements, note) values
  ('m1', 'kv1nsi', 'kv1nsi', 'head', true, '{"Глава клана"}', null),
  ('m2', 'Alsu', 'Alsu', 'deputy', true, '{}', null),
  ('m3', 'EuRoLux_', 'Алексей', 'developer', true, '{"Разработчик сайта"}', null)
on conflict (id) do nothing;

insert into public.epsilon_competitions (id, name, place, prize, status, result) values
  ('c1', 'Турнир EPSILON', 1, '5 000 000 монет', 'current', 'Текущий лидер клана — цель клана вернуть Топ-1.'),
  ('c2', 'Турнир EPSILON', 2, '3 000 000 монет', 'pending', 'Следующая цель после победы.'),
  ('c3', 'Турнир EPSILON', 3, '1 000 000 монет', 'done',    'Текущая позиция EPSILON в рейтинге.')
on conflict (id) do nothing;

insert into public.epsilon_news (id, type, date, title, text) values
  ('n1', 'announcement', '2026-12-01', 'Набор в EPSILON открыт', 'Клан EPSILON объявляет об открытии набора. Подать заявку можно через Discord.'),
  ('n2', 'result',       '2026-11-24', 'Итоги турнира EPSILON', 'Завершены внутренние соревнования клана, призовые распределены.'),
  ('n3', 'roster',       '2026-11-15', 'Изменения состава',     'Объявлены изменения в составе клана, переходы участников.')
on conflict (id) do nothing;

insert into public.epsilon_achievements (id, name, description) values
  ('a1', 'Глава клана',      'EuRoLux_ — глава клана EPSILON.'),
  ('a2', 'Топ-3 MagicWorld', 'Клан стабильно входит в топ-3 сервера.')
on conflict (id) do nothing;

insert into public.epsilon_wipes (id, date, reason, left_count) values
  ('w1', '2026-09-01', 'Серверная перезагрузка', '2 участника')
on conflict (id) do nothing;

insert into public.epsilon_diplomacy (id, clan, status) values
  ('d1', 'Клан «Стальной Альфа»', 'Альянс')
on conflict (id) do nothing;

insert into public.epsilon_honor (id, nick, text) values
  ('h1', 'EuRoLux_', 'За победу над топ-кланом за сезон.')
on conflict (id) do nothing;

insert into public.epsilon_history (id, date, level, exp, note) values
  ('h1', '2026-11-01', 12, 1843200, 'Набор в новый состав.')
on conflict (id) do nothing;

-- ------------------------------------------------------------
-- 6. Права доступа (GRANT) для ролей anon / authenticated
-- ------------------------------------------------------------
grant usage on schema public to anon, authenticated;
grant select on all tables in schema public to anon, authenticated;
grant all on all tables in schema public to authenticated;

-- ------------------------------------------------------------
-- 7. После регистрации главы выполните (подставьте свой ник):
-- Назначить роли руководства (выполнить после регистрации аккаунтов):
update public.epsilon_profiles set role = 'member' where role = 'head' and lower(nick) <> lower('kv1nsi');
update public.epsilon_profiles set role = 'head' where lower(nick) = lower('kv1nsi');
update public.epsilon_profiles set role = 'deputy' where lower(nick) = lower('Alsu');
update public.epsilon_profiles set role = 'developer' where lower(nick) in (lower('EuRoLux_'), lower('EuRoLux-Dev'));
-- ------------------------------------------------------------
