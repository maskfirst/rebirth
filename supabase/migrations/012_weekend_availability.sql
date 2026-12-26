-- Kateri vikendi komu ustrezajo (vikend = datum sobote). Samo dodaja.
create table public.availability (
  group_id uuid not null references public.groups on delete cascade,
  member_id uuid not null references public.members on delete cascade,
  sat date not null check (extract(isodow from sat) = 6),
  primary key (group_id, sat, member_id)
);
create index availability_member_idx on public.availability (member_id);
alter table public.availability enable row level security;
revoke all on public.availability from anon, authenticated;

create function public.set_weekend(p_token uuid, p_sat date, p_on boolean) returns void
language plpgsql volatile security definer set search_path = public as $$
declare m public.members := public._member(p_token);
begin
  if p_on then
    if extract(year from p_sat) <> (select year from public.groups where id = m.group_id) then raise exception 'bad_date'; end if;
    insert into public.availability (group_id, member_id, sat) values (m.group_id, m.id, p_sat) on conflict do nothing;
  else
    delete from public.availability where group_id = m.group_id and member_id = m.id and sat = p_sat;
  end if;
end $$;
revoke execute on function public.set_weekend(uuid, date, boolean) from public;
grant execute on function public.set_weekend(uuid, date, boolean) to anon, authenticated;

do $do$
declare a text := pg_get_functiondef('public.get_state(uuid)'::regprocedure);
begin
  if position('''stories'', (select' in a) = 0 then raise exception 'nepričakovana definicija'; end if;
  execute replace(a, '''stories'', (select', '''weekends'', (select coalesce(json_agg(json_build_object(''sat'', sat, ''member_id'', member_id) order by sat), ''[]'')
                 from public.availability where group_id = m.group_id),
    ''stories'', (select');
end $do$;
