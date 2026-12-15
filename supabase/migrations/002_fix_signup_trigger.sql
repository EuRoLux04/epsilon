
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
