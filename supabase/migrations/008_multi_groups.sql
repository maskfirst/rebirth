-- ===== Rebirth · več skupin na profil =====
-- Samo dodaja: seznam mojih skupin z zadnjim tujim sporočilom (za piko "neprebrano")
create function public.my_groups(p_profile text) returns json
language plpgsql stable security definer set search_path = public as $$
declare r public.profiles := public._profile(p_profile);
begin
  return (select coalesce(json_agg(json_build_object('id', g.id, 'token', m.token, 'name', g.name, 'code', g.code,
      'members', (select count(*) from public.members x where x.group_id = g.id and x.active),
      'last_id', (select coalesce(max(s.id), 0) from public.messages s where s.group_id = g.id and s.member_id is distinct from m.id))
      order by m.created_at), '[]')
    from public.members m join public.groups g on g.id = m.group_id
    where m.profile_id = r.id and m.active);
end $$;
revoke execute on function public.my_groups(text) from public;
grant execute on function public.my_groups(text) to anon, authenticated;

-- Obvestilo pove, iz katere skupine je, da dotik odpre pravo
do $do$
declare a text := pg_get_functiondef('public._notify()'::regprocedure);
begin
  if position('''go'', go)' in a) = 0 or position('tag := ''chat'';' in a) = 0 then raise exception 'nepričakovana definicija'; end if;
  a := replace(a, '''go'', go)', '''go'', go, ''g'', new.group_id)');
  execute replace(a, 'tag := ''chat'';', 'tag := ''chat-'' || new.group_id;');
end $do$;
