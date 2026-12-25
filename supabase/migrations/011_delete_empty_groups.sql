-- Ko skupino zapusti zadnji aktivni član, se skupina z vso vsebino izbriše.
-- Zaklep vrstice skupine prepreči, da bi se kdo pridružil ravno med brisanjem (group_join uporablja isti zaklep).
create or replace function public.group_leave(p_token uuid) returns void
language plpgsql volatile security definer set search_path = public as $$
declare m public.members := public._member(p_token);
begin
  perform 1 from public.groups where id = m.group_id for update;
  update public.members set active = false where id = m.id;
  delete from public.groups g where g.id = m.group_id
    and not exists (select 1 from public.members x where x.group_id = g.id and x.active);
end $$;

-- Že obstoječe skupine brez članov in brez vsebine
delete from public.groups g
where not exists (select 1 from public.members x where x.group_id = g.id and x.active)
  and not exists (select 1 from public.messages x where x.group_id = g.id)
  and not exists (select 1 from public.expenses x where x.group_id = g.id)
  and not exists (select 1 from public.stories x where x.group_id = g.id)
  and not exists (select 1 from public.proposals x where x.group_id = g.id)
  and not exists (select 1 from public.trips x where x.group_id = g.id and x.dest <> '');
