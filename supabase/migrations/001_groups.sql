-- ===== Rebirth · skupine s prijatelji =====
-- Dostop iz aplikacije gre SAMO prek funkcij (RPC), ki preverijo osebni ključ člana (token).
-- Tabele imajo vklopljen RLS brez pravil, zato jih javni ključ ne more brati neposredno.

create table public.groups (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 60),
  code text not null unique,
  year int not null default 2027,
  created_at timestamptz not null default now()
);

create table public.members (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.groups on delete cascade,
  name text not null check (char_length(name) between 1 and 40),
  token uuid not null unique default gen_random_uuid(),
  color smallint not null default 0,
  created_at timestamptz not null default now()
);
create index members_group_idx on public.members (group_id);

create table public.trips (
  group_id uuid not null references public.groups on delete cascade,
  month smallint not null check (month between 0 and 11),
  dest text not null default '' check (char_length(dest) <= 80),
  dest_id text check (char_length(dest_id) <= 40),
  date date,
  done boolean not null default false,
  updated_by uuid references public.members on delete set null,
  updated_at timestamptz not null default now(),
  primary key (group_id, month)
);

create table public.proposals (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.groups on delete cascade,
  month smallint not null check (month between 0 and 11),
  dest_id text not null check (char_length(dest_id) <= 40),
  dest_name text not null check (char_length(dest_name) between 1 and 80),
  proposed_by uuid references public.members on delete set null,
  created_at timestamptz not null default now(),
  unique (group_id, month, dest_id)
);

create table public.votes (
  proposal_id uuid not null references public.proposals on delete cascade,
  member_id uuid not null references public.members on delete cascade,
  primary key (proposal_id, member_id)
);
create index votes_member_idx on public.votes (member_id);

create table public.expenses (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.groups on delete cascade,
  month smallint not null check (month between 0 and 11),
  cat text not null check (cat in ('travel', 'sleep', 'food', 'fun', 'other')),
  amount numeric(10, 2) not null check (amount > 0 and amount < 100000),
  note text not null default '' check (char_length(note) <= 120),
  paid_by uuid references public.members on delete set null,
  created_by uuid references public.members on delete set null,
  created_at timestamptz not null default now()
);
create index expenses_group_idx on public.expenses (group_id);
create index expenses_paid_by_idx on public.expenses (paid_by);
create index expenses_created_by_idx on public.expenses (created_by);

create table public.stories (
  group_id uuid not null references public.groups on delete cascade,
  month smallint not null check (month between 0 and 11),
  member_id uuid not null references public.members on delete cascade,
  text text not null check (char_length(text) between 1 and 10000),
  updated_at timestamptz not null default now(),
  primary key (group_id, month, member_id)
);
create index stories_member_idx on public.stories (member_id);
create index trips_updated_by_idx on public.trips (updated_by);
create index proposals_proposed_by_idx on public.proposals (proposed_by);

alter table public.groups enable row level security;
alter table public.members enable row level security;
alter table public.trips enable row level security;
alter table public.proposals enable row level security;
alter table public.votes enable row level security;
alter table public.expenses enable row level security;
alter table public.stories enable row level security;

revoke all on public.groups, public.members, public.trips, public.proposals,
  public.votes, public.expenses, public.stories from anon, authenticated;

-- ---------- Notranje pomožne funkcije ----------
create function public._member(p_token uuid) returns public.members
language plpgsql stable security definer set search_path = public as $$
declare m public.members;
begin
  select * into m from public.members where token = p_token;
  if not found then raise exception 'invalid_token' using errcode = '28000'; end if;
  return m;
end $$;

create function public._gen_code() returns text
language plpgsql volatile security definer set search_path = public as $$
declare
  alphabet constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; -- 32 znakov, brez 0/O/1/I
  c text;
  b bytea;
begin
  loop
    b := extensions.gen_random_bytes(6);
    c := '';
    for i in 0..5 loop
      c := c || substr(alphabet, 1 + (get_byte(b, i) % 32), 1);
    end loop;
    exit when not exists (select 1 from public.groups where code = c);
  end loop;
  return c;
end $$;

revoke execute on function public._member(uuid) from public, anon, authenticated;
revoke execute on function public._gen_code() from public, anon, authenticated;

-- ---------- Javne funkcije (API) ----------
create function public.create_group(p_group_name text, p_member_name text) returns json
language plpgsql volatile security definer set search_path = public as $$
declare g public.groups; m public.members;
begin
  if coalesce(trim(p_group_name), '') = '' or coalesce(trim(p_member_name), '') = '' then
    raise exception 'name_required';
  end if;
  insert into public.groups (name, code) values (left(trim(p_group_name), 60), public._gen_code()) returning * into g;
  insert into public.members (group_id, name, color) values (g.id, left(trim(p_member_name), 40), 0) returning * into m;
  insert into public.trips (group_id, month) select g.id, x from generate_series(0, 11) x;
  return json_build_object('token', m.token, 'member_id', m.id, 'code', g.code);
end $$;

create function public.join_group(p_code text, p_member_name text) returns json
language plpgsql volatile security definer set search_path = public as $$
declare g public.groups; m public.members; n int;
begin
  if coalesce(trim(p_member_name), '') = '' then raise exception 'name_required'; end if;
  select * into g from public.groups where code = upper(trim(p_code));
  if not found then raise exception 'group_not_found'; end if;
  select count(*) into n from public.members where group_id = g.id;
  if n >= 20 then raise exception 'group_full'; end if;
  insert into public.members (group_id, name, color) values (g.id, left(trim(p_member_name), 40), n) returning * into m;
  return json_build_object('token', m.token, 'member_id', m.id, 'code', g.code);
end $$;

create function public.get_state(p_token uuid) returns json
language plpgsql stable security definer set search_path = public as $$
declare m public.members := public._member(p_token);
begin
  return json_build_object(
    'me', m.id,
    'group', (select json_build_object('id', id, 'name', name, 'code', code, 'year', year)
              from public.groups where id = m.group_id),
    'members', (select coalesce(json_agg(json_build_object('id', id, 'name', name, 'color', color) order by created_at), '[]')
                from public.members where group_id = m.group_id),
    'trips', (select coalesce(json_agg(json_build_object('month', month, 'dest', dest, 'dest_id', dest_id,
                'date', date, 'done', done) order by month), '[]')
              from public.trips where group_id = m.group_id),
    'proposals', (select coalesce(json_agg(json_build_object('id', p.id, 'month', p.month, 'dest_id', p.dest_id,
                    'dest_name', p.dest_name, 'proposed_by', p.proposed_by,
                    'votes', (select coalesce(json_agg(v.member_id), '[]') from public.votes v where v.proposal_id = p.id))
                    order by p.created_at), '[]')
                  from public.proposals p where p.group_id = m.group_id),
    'expenses', (select coalesce(json_agg(json_build_object('id', id, 'month', month, 'cat', cat, 'amount', amount,
                   'note', note, 'paid_by', paid_by) order by created_at), '[]')
                 from public.expenses where group_id = m.group_id),
    'stories', (select coalesce(json_agg(json_build_object('month', month, 'member_id', member_id, 'text', text,
                  'updated_at', updated_at) order by updated_at), '[]')
                from public.stories where group_id = m.group_id)
  );
end $$;

create function public.update_trip(p_token uuid, p_month int, p_dest text, p_dest_id text, p_date date, p_done boolean) returns void
language plpgsql volatile security definer set search_path = public as $$
declare m public.members := public._member(p_token);
begin
  insert into public.trips (group_id, month, dest, dest_id, date, done, updated_by, updated_at)
  values (m.group_id, p_month, left(coalesce(trim(p_dest), ''), 80), nullif(p_dest_id, ''), p_date, coalesce(p_done, false), m.id, now())
  on conflict (group_id, month) do update set
    dest = excluded.dest, dest_id = excluded.dest_id, date = excluded.date, done = excluded.done,
    updated_by = excluded.updated_by, updated_at = now();
end $$;

create function public.propose(p_token uuid, p_month int, p_dest_id text, p_dest_name text) returns uuid
language plpgsql volatile security definer set search_path = public as $$
declare m public.members := public._member(p_token); pid uuid;
begin
  insert into public.proposals (group_id, month, dest_id, dest_name, proposed_by)
  values (m.group_id, p_month, p_dest_id, left(trim(p_dest_name), 80), m.id)
  on conflict (group_id, month, dest_id) do nothing;
  select id into pid from public.proposals where group_id = m.group_id and month = p_month and dest_id = p_dest_id;
  insert into public.votes (proposal_id, member_id) values (pid, m.id) on conflict do nothing;
  return pid;
end $$;

create function public.toggle_vote(p_token uuid, p_proposal_id uuid) returns void
language plpgsql volatile security definer set search_path = public as $$
declare m public.members := public._member(p_token);
begin
  if not exists (select 1 from public.proposals where id = p_proposal_id and group_id = m.group_id) then
    raise exception 'not_found';
  end if;
  if exists (select 1 from public.votes where proposal_id = p_proposal_id and member_id = m.id) then
    delete from public.votes where proposal_id = p_proposal_id and member_id = m.id;
  else
    insert into public.votes (proposal_id, member_id) values (p_proposal_id, m.id);
  end if;
end $$;

create function public.delete_proposal(p_token uuid, p_proposal_id uuid) returns void
language plpgsql volatile security definer set search_path = public as $$
declare m public.members := public._member(p_token);
begin
  delete from public.proposals where id = p_proposal_id and group_id = m.group_id;
end $$;

create function public.add_expense(p_token uuid, p_month int, p_cat text, p_amount numeric, p_note text, p_paid_by uuid) returns uuid
language plpgsql volatile security definer set search_path = public as $$
declare m public.members := public._member(p_token); payer uuid := coalesce(p_paid_by, m.id); eid uuid;
begin
  if not exists (select 1 from public.members where id = payer and group_id = m.group_id) then
    raise exception 'payer_not_in_group';
  end if;
  insert into public.expenses (group_id, month, cat, amount, note, paid_by, created_by)
  values (m.group_id, p_month, p_cat, round(p_amount, 2), left(coalesce(p_note, ''), 120), payer, m.id)
  returning id into eid;
  return eid;
end $$;

create function public.delete_expense(p_token uuid, p_id uuid) returns void
language plpgsql volatile security definer set search_path = public as $$
declare m public.members := public._member(p_token);
begin
  delete from public.expenses where id = p_id and group_id = m.group_id;
end $$;

create function public.save_story(p_token uuid, p_month int, p_text text) returns void
language plpgsql volatile security definer set search_path = public as $$
declare m public.members := public._member(p_token);
begin
  if coalesce(trim(p_text), '') = '' then
    delete from public.stories where group_id = m.group_id and month = p_month and member_id = m.id;
  else
    insert into public.stories (group_id, month, member_id, text, updated_at)
    values (m.group_id, p_month, m.id, left(p_text, 10000), now())
    on conflict (group_id, month, member_id) do update set text = excluded.text, updated_at = now();
  end if;
end $$;

revoke execute on function
  public.create_group(text, text), public.join_group(text, text), public.get_state(uuid),
  public.update_trip(uuid, int, text, text, date, boolean), public.propose(uuid, int, text, text),
  public.toggle_vote(uuid, uuid), public.delete_proposal(uuid, uuid),
  public.add_expense(uuid, int, text, numeric, text, uuid), public.delete_expense(uuid, uuid),
  public.save_story(uuid, int, text)
from public;

grant execute on function
  public.create_group(text, text), public.join_group(text, text), public.get_state(uuid),
  public.update_trip(uuid, int, text, text, date, boolean), public.propose(uuid, int, text, text),
  public.toggle_vote(uuid, uuid), public.delete_proposal(uuid, uuid),
  public.add_expense(uuid, int, text, numeric, text, uuid), public.delete_expense(uuid, uuid),
  public.save_story(uuid, int, text)
to anon, authenticated;
