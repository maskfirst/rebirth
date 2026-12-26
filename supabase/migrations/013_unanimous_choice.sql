-- ===== Rebirth · destinacija je izbrana, ko se strinjajo vsi aktivni člani =====
create function public._push_send(p_group uuid, p_actor uuid, p_note jsonb) returns void
language plpgsql volatile security definer set search_path = public as $$
begin
  if json_array_length(public._push_targets(p_group, p_actor)) = 0 then return; end if;
  perform net.http_post(
    url := 'https://lfyuwjkamblvlvsfxeru.supabase.co/functions/v1/push',
    headers := jsonb_build_object('Content-Type', 'application/json',
      'x-push-secret', (select value from public.app_config where key = 'push_secret')),
    body := jsonb_build_object('group_id', p_group, 'actor', p_actor,
      'note', p_note || jsonb_build_object('title', (select name from public.groups where id = p_group), 'g', p_group)));
exception when others then
  raise warning 'push: %', sqlerrm; -- obvestilo ne sme nikoli preprečiti shranjevanja
end $$;

create function public._month_name(p_month int) returns text language sql immutable set search_path = public as $$
  select (array['januar','februar','marec','april','maj','junij','julij','avgust','september','oktober','november','december'])[p_month + 1]
$$;

create or replace function public._notify() returns trigger
language plpgsql volatile security definer set search_path = public as $$
declare actor uuid; who text; note jsonb;
begin
  if tg_table_name = 'messages' then actor := new.member_id;
  elsif tg_table_name = 'proposals' then actor := new.proposed_by;
  else actor := new.id; end if;
  select name into who from public.members where id = actor;
  if tg_table_name = 'messages' then
    note := jsonb_build_object('body', who || ': ' || left(new.text, 140), 'tag', 'chat-' || new.group_id, 'go', 'chat');
  elsif tg_table_name = 'proposals' then
    note := jsonb_build_object('body', who || ' priporoča: ' || new.dest_name || ' (' || public._month_name(new.month) || '). Se strinjaš?',
      'tag', 'proposal-' || new.id, 'go', 'year', 'm', new.month);
  else note := jsonb_build_object('body', 'Nov član skupine: ' || who, 'tag', 'member-' || new.id, 'go', 'chat'); end if;
  perform public._push_send(new.group_id, actor, note);
  return null;
exception when others then
  raise warning 'push: %', sqlerrm;
  return null;
end $$;

-- Če se za predlog strinjajo vsi aktivni člani, postane destinacija meseca (že izbrana ima prednost)
create function public._settle(p_group uuid, p_month int, p_actor uuid) returns void
language plpgsql volatile security definer set search_path = public as $$
declare t public.trips; p public.proposals;
begin
  select * into t from public.trips where group_id = p_group and month = p_month for update;
  if not found or t.done or t.dest <> '' then return; end if;
  select x.* into p from public.proposals x
  where x.group_id = p_group and x.month = p_month
    and exists (select 1 from public.members m where m.group_id = p_group and m.active)
    and not exists (select 1 from public.members m where m.group_id = p_group and m.active
      and not exists (select 1 from public.votes v where v.proposal_id = x.id and v.member_id = m.id))
  order by x.created_at limit 1;
  if not found then return; end if;
  update public.trips set dest = p.dest_name, dest_id = nullif(p.dest_id, ''), updated_by = p_actor, updated_at = now()
  where group_id = p_group and month = p_month;
  perform public._push_send(p_group, p_actor, jsonb_build_object('body', 'Vsi ste za: ' || p.dest_name || ' (' || public._month_name(p_month) || ') 🎉',
    'tag', 'chosen-' || p.id, 'go', 'year', 'm', p_month));
end $$;
revoke execute on function public._push_send(uuid, uuid, jsonb), public._month_name(int), public._settle(uuid, int, uuid), public._notify() from public, anon, authenticated;

create or replace function public.propose(p_token uuid, p_month int, p_dest_id text, p_dest_name text) returns uuid
language plpgsql volatile security definer set search_path = public as $$
declare m public.members := public._member(p_token); pid uuid;
begin
  insert into public.proposals (group_id, month, dest_id, dest_name, proposed_by)
  values (m.group_id, p_month, p_dest_id, left(trim(p_dest_name), 80), m.id)
  on conflict (group_id, month, dest_id) do nothing;
  select id into pid from public.proposals where group_id = m.group_id and month = p_month and dest_id = p_dest_id;
  perform 1 from public.trips where group_id = m.group_id and month = p_month for update; -- hkratni glasovi po vrsti
  insert into public.votes (proposal_id, member_id) values (pid, m.id) on conflict do nothing;
  perform public._settle(m.group_id, p_month, m.id);
  return pid;
end $$;

create or replace function public.toggle_vote(p_token uuid, p_proposal_id uuid) returns void
language plpgsql volatile security definer set search_path = public as $$
declare m public.members := public._member(p_token); p public.proposals;
begin
  select * into p from public.proposals where id = p_proposal_id and group_id = m.group_id;
  if not found then raise exception 'not_found'; end if;
  perform 1 from public.trips where group_id = m.group_id and month = p.month for update;
  if exists (select 1 from public.votes where proposal_id = p.id and member_id = m.id) then
    delete from public.votes where proposal_id = p.id and member_id = m.id;
    update public.trips set dest = '', dest_id = null, updated_by = m.id, updated_at = now()
    where group_id = m.group_id and month = p.month and dest_id = p.dest_id and not done;
  else
    insert into public.votes (proposal_id, member_id) values (p.id, m.id);
  end if;
  perform public._settle(m.group_id, p.month, m.id);
end $$;

-- Član se z izbrano destinacijo ne strinja več: vrne se med predloge brez njegovega glasu
create function public.unchoose(p_token uuid, p_month int) returns void
language plpgsql volatile security definer set search_path = public as $$
declare m public.members := public._member(p_token); t public.trips; did text; pid uuid;
begin
  select * into t from public.trips where group_id = m.group_id and month = p_month for update;
  if not found or t.dest = '' then return; end if;
  did := coalesce(t.dest_id, left('x:' || lower(t.dest), 40));
  select id into pid from public.proposals where group_id = m.group_id and month = p_month and dest_id = did;
  if pid is null then
    insert into public.proposals (group_id, month, dest_id, dest_name, proposed_by)
    values (m.group_id, p_month, did, t.dest, m.id) returning id into pid;
  end if;
  delete from public.votes where proposal_id = pid and member_id = m.id;
  update public.trips set dest = '', dest_id = null, done = false, updated_by = m.id, updated_at = now()
  where group_id = m.group_id and month = p_month;
  perform public._settle(m.group_id, p_month, m.id);
end $$;

-- Datum in "opravljeno" brez destinacije, da shranjevanje ne povozi skupne izbire
create function public.set_trip_plan(p_token uuid, p_month int, p_date date, p_done boolean) returns void
language plpgsql volatile security definer set search_path = public as $$
declare m public.members := public._member(p_token);
begin
  update public.trips set date = p_date, done = coalesce(p_done, false), updated_by = m.id, updated_at = now()
  where group_id = m.group_id and month = p_month;
end $$;
revoke execute on function public.unchoose(uuid, int), public.set_trip_plan(uuid, int, date, boolean) from public;
grant execute on function public.unchoose(uuid, int), public.set_trip_plan(uuid, int, date, boolean) to anon, authenticated;

-- Ko nekdo odide, se lahko strinjajo vsi preostali
create or replace function public.group_leave(p_token uuid) returns void
language plpgsql volatile security definer set search_path = public as $$
declare m public.members := public._member(p_token); k int;
begin
  perform 1 from public.groups where id = m.group_id for update;
  update public.members set active = false where id = m.id;
  delete from public.groups g where g.id = m.group_id
    and not exists (select 1 from public.members x where x.group_id = g.id and x.active);
  for k in select distinct month from public.proposals where group_id = m.group_id loop
    perform public._settle(m.group_id, k, m.id);
  end loop;
end $$;
