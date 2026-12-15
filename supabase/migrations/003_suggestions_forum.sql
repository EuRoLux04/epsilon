-- BLEACH suggestions forum ("Предложки")
-- Safe/idempotent. Does NOT drop existing tables/data.
-- Run in Supabase SQL Editor or via Management API.

create table if not exists public.epsilon_suggestions (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  author_nick text not null default '',
  title text not null check (char_length(trim(title)) between 3 and 120),
  body text not null check (char_length(trim(body)) between 5 and 4000),
  category text not null default 'other'
    check (category in ('events', 'site', 'clan', 'other')),
  status text not null default 'new'
    check (status in ('new', 'review', 'accepted', 'declined', 'done')),
  admin_note text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists epsilon_suggestions_created_idx
  on public.epsilon_suggestions (created_at desc);
create index if not exists epsilon_suggestions_author_idx
  on public.epsilon_suggestions (author_id);

create table if not exists public.epsilon_suggestion_replies (
  id uuid primary key default gen_random_uuid(),
  suggestion_id uuid not null references public.epsilon_suggestions(id) on delete cascade,
  author_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  author_nick text not null default '',
  body text not null check (char_length(trim(body)) between 1 and 2000),
  created_at timestamptz not null default now()
);

create index if not exists epsilon_suggestion_replies_suggestion_idx
  on public.epsilon_suggestion_replies (suggestion_id, created_at asc);

alter table public.epsilon_suggestions enable row level security;
alter table public.epsilon_suggestion_replies enable row level security;

-- Suggestions: everyone reads, logged-in users create own, staff moderate, author/staff delete.
drop policy if exists epsilon_suggestions_select on public.epsilon_suggestions;
create policy epsilon_suggestions_select on public.epsilon_suggestions
  for select to anon, authenticated using (true);

drop policy if exists epsilon_suggestions_insert_own on public.epsilon_suggestions;
create policy epsilon_suggestions_insert_own on public.epsilon_suggestions
  for insert to authenticated with check (author_id = auth.uid());

drop policy if exists epsilon_suggestions_update_staff on public.epsilon_suggestions;
create policy epsilon_suggestions_update_staff on public.epsilon_suggestions
  for update to authenticated
  using (public.epsilon_is_staff())
  with check (public.epsilon_is_staff());

drop policy if exists epsilon_suggestions_delete_own_or_staff on public.epsilon_suggestions;
create policy epsilon_suggestions_delete_own_or_staff on public.epsilon_suggestions
  for delete to authenticated
  using (author_id = auth.uid() or public.epsilon_is_staff());

-- Replies: everyone reads, logged-in users create own, author/staff delete.
drop policy if exists epsilon_suggestion_replies_select on public.epsilon_suggestion_replies;
create policy epsilon_suggestion_replies_select on public.epsilon_suggestion_replies
  for select to anon, authenticated using (true);

drop policy if exists epsilon_suggestion_replies_insert_own on public.epsilon_suggestion_replies;
create policy epsilon_suggestion_replies_insert_own on public.epsilon_suggestion_replies
  for insert to authenticated with check (author_id = auth.uid());

drop policy if exists epsilon_suggestion_replies_delete_own_or_staff on public.epsilon_suggestion_replies;
create policy epsilon_suggestion_replies_delete_own_or_staff on public.epsilon_suggestion_replies
  for delete to authenticated
  using (author_id = auth.uid() or public.epsilon_is_staff());

-- Table grants (RLS still enforces row rules).
grant select on public.epsilon_suggestions to anon, authenticated;
grant insert, update, delete on public.epsilon_suggestions to authenticated;
grant select on public.epsilon_suggestion_replies to anon, authenticated;
grant insert, delete on public.epsilon_suggestion_replies to authenticated;
