-- ===== Rebirth · klepet skupine =====
-- Samo dodaja novo tabelo in funkcije; obstoječih podatkov ne spreminja.

create table public.messages (
  id bigint generated always as identity primary key,
  group_id uuid not null references public.groups on delete cascade,
  member_id uuid references public.members on delete set null,
  text text not null check (char_length(text) between 1 and 2000),
  created_at timestamptz not null default now()
);
create index messages_group_id_idx on public.messages (group_id, id);
create index messages_member_idx on public.messages (member_id);

alter table public.messages enable row level security;
revoke all on public.messages from anon, authenticated;

create function public.send_message(p_token uuid, p_text text) returns json
language plpgsql volatile security definer set search_path = public as $$
declare m public.members := public._member(p_token); r public.messages;
begin
  if coalesce(trim(p_text), '') = '' then raise exception 'empty_message'; end if;
  insert into public.messages (group_id, member_id, text)
  values (m.group_id, m.id, left(trim(p_text), 2000)) returning * into r;
  return json_build_object('id', r.id, 'member_id', r.member_id, 'text', r.text, 'created_at', r.created_at);
end $$;

-- Sporočila po p_after_id (0 = zadnjih p_limit sporočil), urejena od starejših k novejšim
create function public.get_messages(p_token uuid, p_after_id bigint default 0, p_limit int default 200) returns json
language plpgsql stable security definer set search_path = public as $$
declare m public.members := public._member(p_token);
begin
  return (
    select coalesce(json_agg(json_build_object('id', x.id, 'member_id', x.member_id, 'text', x.text,
      'created_at', x.created_at) order by x.id), '[]')
    from (
      select * from public.messages
      where group_id = m.group_id and id > coalesce(p_after_id, 0)
      order by id desc
      limit least(greatest(coalesce(p_limit, 200), 1), 500)
    ) x
  );
end $$;

revoke execute on function public.send_message(uuid, text), public.get_messages(uuid, bigint, int) from public;
grant execute on function public.send_message(uuid, text), public.get_messages(uuid, bigint, int) to anon, authenticated;
