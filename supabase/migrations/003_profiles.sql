-- ===== Rebirth · profili z osebno kodo =====
-- Profil = uporabniško ime + 16-mestna osebna koda (80 bitov naključja). V bazi je samo zgoščena koda.
-- Samo dodaja; obstoječih podatkov ne spreminja.

create table public.profiles (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 40),
  code_hash text not null unique,
  plan jsonb check (pg_column_size(plan) < 500000),
  created_at timestamptz not null default now()
);
alter table public.profiles enable row level security;
revoke all on public.profiles from anon, authenticated;

alter table public.members add column profile_id uuid references public.profiles on delete set null;
alter table public.members add column active boolean not null default true; -- false = zapustil skupino
create unique index members_profile_group_idx on public.members (profile_id, group_id);

-- ---------- Notranje ----------
create function public._hash_code(p_code text) returns text
language sql immutable set search_path = public as $$
  select encode(extensions.digest(regexp_replace(upper(coalesce(p_code, '')), '[^A-Z0-9]', '', 'g'), 'sha256'), 'hex')
$$;

create function public._profile(p_profile text) returns public.profiles
language plpgsql stable security definer set search_path = public as $$
declare r public.profiles;
begin
  select * into r from public.profiles where code_hash = public._hash_code(p_profile);
  if not found then raise exception 'invalid_profile' using errcode = '28000'; end if;
  return r;
end $$;

create or replace function public._member(p_token uuid) returns public.members
language plpgsql stable security definer set search_path = public as $$
declare m public.members;
begin
  select * into m from public.members where token = p_token and active;
  if not found then raise exception 'invalid_token' using errcode = '28000'; end if;
  return m;
end $$;

revoke execute on function public._hash_code(text), public._profile(text) from public, anon, authenticated;

-- ---------- Profil ----------
create function public.profile_create(p_name text) returns json
language plpgsql volatile security definer set search_path = public as $$
declare
  alphabet constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  b bytea := extensions.gen_random_bytes(16);
  c text := '';
  r public.profiles;
begin
  if coalesce(trim(p_name), '') = '' then raise exception 'name_required'; end if;
  for i in 0..15 loop
    c := c || substr(alphabet, 1 + (get_byte(b, i) % 32), 1);
  end loop;
  insert into public.profiles (name, code_hash) values (left(trim(p_name), 40), public._hash_code(c)) returning * into r;
  return json_build_object('id', r.id, 'name', r.name, 'code', c);
end $$;

create function public.profile_get(p_profile text) returns json
language plpgsql stable security definer set search_path = public as $$
declare r public.profiles := public._profile(p_profile);
begin
  return json_build_object('id', r.id, 'name', r.name, 'plan', r.plan,
    'groups', (select coalesce(json_agg(json_build_object('token', m.token, 'name', g.name, 'code', g.code)
                 order by m.created_at desc), '[]')
               from public.members m join public.groups g on g.id = m.group_id
               where m.profile_id = r.id and m.active));
end $$;

create function public.profile_rename(p_profile text, p_name text) returns void
language plpgsql volatile security definer set search_path = public as $$
declare r public.profiles := public._profile(p_profile);
begin
  if coalesce(trim(p_name), '') = '' then raise exception 'name_required'; end if;
  update public.profiles set name = left(trim(p_name), 40) where id = r.id;
  update public.members set name = left(trim(p_name), 40) where profile_id = r.id;
end $$;

create function public.profile_save_plan(p_profile text, p_plan jsonb) returns void
language plpgsql volatile security definer set search_path = public as $$
declare r public.profiles := public._profile(p_profile);
begin
  update public.profiles set plan = p_plan where id = r.id;
end $$;

-- ---------- Skupine prek profila ----------
create function public.group_create(p_profile text, p_group_name text) returns json
language plpgsql volatile security definer set search_path = public as $$
declare r public.profiles := public._profile(p_profile); g public.groups; m public.members;
begin
  if coalesce(trim(p_group_name), '') = '' then raise exception 'name_required'; end if;
  insert into public.groups (name, code) values (left(trim(p_group_name), 60), public._gen_code()) returning * into g;
  insert into public.members (group_id, name, color, profile_id) values (g.id, r.name, 0, r.id) returning * into m;
  insert into public.trips (group_id, month) select g.id, x from generate_series(0, 11) x;
  return json_build_object('token', m.token, 'member_id', m.id, 'code', g.code);
end $$;

-- Ponovna pridružitev vrne istega člana (ohrani stroške in zgodbe)
create function public.group_join(p_profile text, p_code text) returns json
language plpgsql volatile security definer set search_path = public as $$
declare r public.profiles := public._profile(p_profile); g public.groups; m public.members; n int;
begin
  select * into g from public.groups where code = upper(trim(p_code)) for update;
  if not found then raise exception 'group_not_found'; end if;
  select * into m from public.members where group_id = g.id and profile_id = r.id;
  if not found or not m.active then
    if (select count(*) from public.members where group_id = g.id and active) >= 20 then
      raise exception 'group_full';
    end if;
    if m.id is not null then
      update public.members set active = true, name = r.name where id = m.id returning * into m;
    else
      select count(*) into n from public.members where group_id = g.id;
      insert into public.members (group_id, name, color, profile_id) values (g.id, r.name, n, r.id) returning * into m;
    end if;
  end if;
  return json_build_object('token', m.token, 'member_id', m.id, 'code', g.code);
end $$;

create function public.group_leave(p_token uuid) returns void
language plpgsql volatile security definer set search_path = public as $$
declare m public.members := public._member(p_token);
begin
  update public.members set active = false where id = m.id;
end $$;

-- get_state: članom doda oznako active
create or replace function public.get_state(p_token uuid) returns json
language plpgsql stable security definer set search_path = public as $$
declare m public.members := public._member(p_token);
begin
  return json_build_object(
    'me', m.id,
    'group', (select json_build_object('id', id, 'name', name, 'code', code, 'year', year)
              from public.groups where id = m.group_id),
    'members', (select coalesce(json_agg(json_build_object('id', id, 'name', name, 'color', color, 'active', active)
                  order by created_at), '[]')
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

revoke execute on function
  public.profile_create(text), public.profile_get(text), public.profile_rename(text, text),
  public.profile_save_plan(text, jsonb), public.group_create(text, text), public.group_join(text, text),
  public.group_leave(uuid)
from public;
grant execute on function
  public.profile_create(text), public.profile_get(text), public.profile_rename(text, text),
  public.profile_save_plan(text, jsonb), public.group_create(text, text), public.group_join(text, text),
  public.group_leave(uuid)
to anon, authenticated;
