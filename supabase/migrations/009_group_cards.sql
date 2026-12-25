-- Kartice skupin: člani za sličice in zadnje sporočilo. Samo doda polji v odgovor my_groups.
do $do$
declare a text := pg_get_functiondef('public.my_groups(text)'::regprocedure);
begin
  if position('''last_id'',' in a) = 0 then raise exception 'nepričakovana definicija'; end if;
  execute replace(a, '''last_id'',', '''people'', (select json_agg(json_build_object(''name'', x.name, ''color'', x.color) order by x.created_at) from public.members x where x.group_id = g.id and x.active),
      ''last'', (select json_build_object(''who'', w.name, ''mine'', s.member_id = m.id, ''text'', left(s.text, 80), ''at'', s.created_at)
        from public.messages s left join public.members w on w.id = s.member_id where s.group_id = g.id order by s.id desc limit 1),
      ''last_id'',');
end $do$;
