-- Nastavljiv proračun na osebo na vikend: osebni (profil) in skupni (skupina)
alter table public.profiles add column weekend_limit int not null default 250 check (weekend_limit between 10 and 5000);
alter table public.groups add column weekend_limit int not null default 250 check (weekend_limit between 10 and 5000);

create function public.profile_set_limit(p_profile text, p_limit int) returns void
language plpgsql volatile security definer set search_path = public as $$
declare r public.profiles := public._profile(p_profile);
begin
  update public.profiles set weekend_limit = p_limit where id = r.id;
end $$;

create function public.group_set_limit(p_token uuid, p_limit int) returns void
language plpgsql volatile security definer set search_path = public as $$
declare m public.members := public._member(p_token);
begin
  update public.groups set weekend_limit = p_limit where id = m.group_id;
end $$;

revoke execute on function public.profile_set_limit(text, int), public.group_set_limit(uuid, int) from public;
grant execute on function public.profile_set_limit(text, int), public.group_set_limit(uuid, int) to anon, authenticated;

-- V obstoječa odgovora (get_state iz 003, profile_get iz 003) doda polje "limit"
do $do$
declare a text := pg_get_functiondef('public.get_state(uuid)'::regprocedure);
        b text := pg_get_functiondef('public.profile_get(text)'::regprocedure);
begin
  if position('''year'', year)' in a) = 0 or position('''plan'', r.plan,' in b) = 0 then raise exception 'nepričakovana definicija'; end if;
  execute replace(a, '''year'', year)', '''year'', year, ''limit'', weekend_limit)');
  execute replace(b, '''plan'', r.plan,', '''plan'', r.plan, ''limit'', r.weekend_limit,');
end $do$;
