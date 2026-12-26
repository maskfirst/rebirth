-- ===== Rebirth · ko potrdijo vsi (vsaj dva), se destinacija oziroma datum potrdi sam in zaklene =====
create or replace function public._settle(p_group uuid, p_month int, p_actor uuid) returns void
language plpgsql volatile security definer set search_path = public as $$
declare t public.trips; p public.proposals; s date; d0 date;
begin
  select * into t from public.trips where group_id = p_group and month = p_month for update;
  if not found or t.done then return; end if;
  if (select count(*) from public.members m where m.group_id = p_group and m.active) < 2 then return; end if;

  if t.dest = '' then
    select x.* into p from public.proposals x
    where x.group_id = p_group and x.month = p_month
      and not exists (select 1 from public.members m where m.group_id = p_group and m.active
        and not exists (select 1 from public.votes v where v.proposal_id = x.id and v.member_id = m.id))
    order by x.created_at limit 1;
    if found then
      update public.trips set dest = p.dest_name, dest_id = nullif(p.dest_id, ''), updated_by = p_actor, updated_at = now()
      where group_id = p_group and month = p_month;
      perform public._push_send(p_group, p_actor, jsonb_build_object('body', 'Potrjeno, vsi ste za: ' || p.dest_name || ' (' || public._month_name(p_month) || ') 🎉',
        'tag', 'chosen-' || p.id, 'go', 'year', 'm', p_month));
    end if;
  end if;

  if t.date is null then
    select a.sat into s from public.availability a
    join public.members m on m.id = a.member_id and m.active
    where a.group_id = p_group and extract(month from a.sat) = p_month + 1
    group by a.sat
    having count(*) = (select count(*) from public.members m where m.group_id = p_group and m.active)
    order by a.sat limit 1;
    if found then
      d0 := case when extract(day from s) = 1 then s else s - 1 end; -- petek, razen če je še v prejšnjem mesecu
      update public.trips set date = d0, updated_by = p_actor, updated_at = now() where group_id = p_group and month = p_month;
      perform public._push_send(p_group, p_actor, jsonb_build_object('body', 'Datum potrjen, vsi lahko: ' || to_char(s - 1, 'FMDD. FMMM.') || ' – ' || to_char(s + 1, 'FMDD. FMMM.') || ' 🎉',
        'tag', 'date-' || p_group || '-' || p_month, 'go', 'year', 'm', p_month));
    end if;
  end if;
end $$;

create or replace function public.propose(p_token uuid, p_month int, p_dest_id text, p_dest_name text) returns uuid
language plpgsql volatile security definer set search_path = public as $$
declare m public.members := public._member(p_token); pid uuid;
begin
  perform 1 from public.trips where group_id = m.group_id and month = p_month for update; -- hkratni glasovi po vrsti
  if exists (select 1 from public.trips where group_id = m.group_id and month = p_month and dest <> '') then raise exception 'locked'; end if;
  insert into public.proposals (group_id, month, dest_id, dest_name, proposed_by)
  values (m.group_id, p_month, p_dest_id, left(trim(p_dest_name), 80), m.id)
  on conflict (group_id, month, dest_id) do nothing;
  select id into pid from public.proposals where group_id = m.group_id and month = p_month and dest_id = p_dest_id;
  insert into public.votes (proposal_id, member_id) values (pid, m.id) on conflict do nothing;
  perform public._settle(m.group_id, p_month, m.id);
  return pid;
end $$;

-- Predlog, za katerega ni več nihče, izgine
create or replace function public.toggle_vote(p_token uuid, p_proposal_id uuid) returns void
language plpgsql volatile security definer set search_path = public as $$
declare m public.members := public._member(p_token); p public.proposals;
begin
  select * into p from public.proposals where id = p_proposal_id and group_id = m.group_id;
  if not found then raise exception 'not_found'; end if;
  perform 1 from public.trips where group_id = m.group_id and month = p.month for update;
  if exists (select 1 from public.trips where group_id = m.group_id and month = p.month and dest <> '') then raise exception 'locked'; end if;
  if exists (select 1 from public.votes where proposal_id = p.id and member_id = m.id) then
    delete from public.votes where proposal_id = p.id and member_id = m.id;
    delete from public.proposals x where x.id = p.id
      and not exists (select 1 from public.votes v join public.members a on a.id = v.member_id and a.active where v.proposal_id = x.id);
  else
    if not exists (select 1 from public.proposals where id = p.id) then raise exception 'not_found'; end if;
    insert into public.votes (proposal_id, member_id) values (p.id, m.id);
  end if;
  perform public._settle(m.group_id, p.month, m.id);
end $$;

create or replace function public.set_weekend(p_token uuid, p_sat date, p_on boolean) returns void
language plpgsql volatile security definer set search_path = public as $$
declare m public.members := public._member(p_token); k int := extract(month from p_sat)::int - 1;
begin
  if extract(year from p_sat) <> (select year from public.groups where id = m.group_id) then raise exception 'bad_date'; end if;
  perform 1 from public.trips where group_id = m.group_id and month = k for update;
  if exists (select 1 from public.trips where group_id = m.group_id and month = k and date is not null) then raise exception 'locked'; end if;
  if p_on then
    insert into public.availability (group_id, member_id, sat) values (m.group_id, m.id, p_sat) on conflict do nothing;
  else
    delete from public.availability where group_id = m.group_id and member_id = m.id and sat = p_sat;
  end if;
  perform public._settle(m.group_id, k, m.id);
end $$;

-- Datum se določi samo s soglasjem, zato se tu shrani le "opravljeno"
create or replace function public.set_trip_plan(p_token uuid, p_month int, p_date date, p_done boolean) returns void
language plpgsql volatile security definer set search_path = public as $$
declare m public.members := public._member(p_token);
begin
  update public.trips set done = coalesce(p_done, false), updated_by = m.id, updated_at = now()
  where group_id = m.group_id and month = p_month;
end $$;

drop function public.unchoose(uuid, int);

-- Neposreden vpis samo še pri prenosu osebnega načrta v novo skupino (en član)
create or replace function public.update_trip(p_token uuid, p_month int, p_dest text, p_dest_id text, p_date date, p_done boolean) returns void
language plpgsql volatile security definer set search_path = public as $$
declare m public.members := public._member(p_token);
begin
  if (select count(*) from public.members where group_id = m.group_id and active) > 1 then raise exception 'locked'; end if;
  insert into public.trips (group_id, month, dest, dest_id, date, done, updated_by, updated_at)
  values (m.group_id, p_month, left(coalesce(trim(p_dest), ''), 80), nullif(p_dest_id, ''), p_date, coalesce(p_done, false), m.id, now())
  on conflict (group_id, month) do update set
    dest = excluded.dest, dest_id = excluded.dest_id, date = excluded.date, done = excluded.done,
    updated_by = excluded.updated_by, updated_at = now();
end $$;

create or replace function public.group_leave(p_token uuid) returns void
language plpgsql volatile security definer set search_path = public as $$
declare m public.members := public._member(p_token); k int;
begin
  perform 1 from public.groups where id = m.group_id for update;
  update public.members set active = false where id = m.id;
  delete from public.groups g where g.id = m.group_id
    and not exists (select 1 from public.members x where x.group_id = g.id and x.active);
  for k in select month from public.trips where group_id = m.group_id order by month loop
    perform public._settle(m.group_id, k, m.id);
  end loop;
end $$;
