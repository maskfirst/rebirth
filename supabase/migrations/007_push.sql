-- ===== Rebirth · potisna obvestila (Web Push) =====
-- Sprožilec v bazi pokliče Edge Function "push", ta pa pošlje šifrirano obvestilo na naprave.
create extension if not exists pg_net with schema extensions;

-- Zasebne nastavitve strežnika (ključi VAPID, skrivnost sprožilca). Dostop ima samo strežnik.
create table public.app_config (key text primary key, value text not null);
alter table public.app_config enable row level security;
revoke all on public.app_config from anon, authenticated;
insert into public.app_config values ('push_secret', encode(extensions.gen_random_bytes(32), 'hex'));

create table public.push_subs (
  endpoint text primary key check (char_length(endpoint) <= 1000),
  profile_id uuid not null references public.profiles on delete cascade,
  p256dh text not null check (char_length(p256dh) <= 200),
  auth text not null check (char_length(auth) <= 100),
  created_at timestamptz not null default now()
);
create index push_subs_profile_idx on public.push_subs (profile_id);
alter table public.push_subs enable row level security;
revoke all on public.push_subs from anon, authenticated;

create function public.push_key() returns text
language sql stable security definer set search_path = public as $$
  select value from public.app_config where key = 'vapid_public'
$$;

-- Dovoljeni so samo naslovi znanih ponudnikov obvestil (Apple, Google, Mozilla, Microsoft)
create function public.push_save(p_profile text, p_endpoint text, p_p256dh text, p_auth text) returns void
language plpgsql volatile security definer set search_path = public as $$
declare r public.profiles := public._profile(p_profile);
begin
  if p_endpoint !~ '^https://([a-z0-9-]+\.)*(push\.apple\.com|fcm\.googleapis\.com|push\.services\.mozilla\.com|notify\.windows\.com)/' then
    raise exception 'bad_endpoint';
  end if;
  insert into public.push_subs (endpoint, profile_id, p256dh, auth) values (p_endpoint, r.id, p_p256dh, p_auth)
  on conflict (endpoint) do update set profile_id = excluded.profile_id, p256dh = excluded.p256dh, auth = excluded.auth, created_at = now();
  delete from public.push_subs where profile_id = r.id and endpoint not in
    (select endpoint from public.push_subs where profile_id = r.id order by created_at desc limit 10);
end $$;

create function public.push_remove(p_profile text, p_endpoint text) returns void
language plpgsql volatile security definer set search_path = public as $$
declare r public.profiles := public._profile(p_profile);
begin
  delete from public.push_subs where endpoint = p_endpoint and profile_id = r.id;
end $$;

revoke execute on function public.push_key(), public.push_save(text, text, text, text), public.push_remove(text, text) from public;
grant execute on function public.push_key(), public.push_save(text, text, text, text), public.push_remove(text, text) to anon, authenticated;

-- ---------- Samo za strežniško funkcijo ----------
create function public._push_config() returns json
language sql stable security definer set search_path = public as $$
  select json_object_agg(key, value) from public.app_config
$$;
create function public._push_init(p_public text, p_private text) returns void
language plpgsql volatile security definer set search_path = public as $$
begin
  if exists (select 1 from public.app_config where key = 'vapid_public') then return; end if;
  insert into public.app_config values ('vapid_public', p_public), ('vapid_private', p_private);
end $$;
create function public._push_targets(p_group uuid, p_actor uuid) returns json
language sql stable security definer set search_path = public as $$
  select coalesce(json_agg(json_build_object('endpoint', s.endpoint, 'p256dh', s.p256dh, 'auth', s.auth)), '[]')
  from public.members m join public.push_subs s on s.profile_id = m.profile_id
  where m.group_id = p_group and m.active and m.id is distinct from p_actor
$$;
create function public._push_gone(p_endpoint text) returns void
language sql volatile security definer set search_path = public as $$
  delete from public.push_subs where endpoint = p_endpoint
$$;
revoke execute on function public._push_config(), public._push_init(text, text), public._push_targets(uuid, uuid), public._push_gone(text) from public, anon, authenticated;
grant execute on function public._push_config(), public._push_init(text, text), public._push_targets(uuid, uuid), public._push_gone(text) to service_role;

-- ---------- Sprožilci ----------
create function public._notify() returns trigger
language plpgsql volatile security definer set search_path = public as $$
declare
  actor uuid; who text; body text; go text; tag text; grp text;
  months constant text[] := array['januar','februar','marec','april','maj','junij','julij','avgust','september','oktober','november','december'];
begin
  if tg_table_name = 'messages' then actor := new.member_id; go := 'chat'; tag := 'chat';
  elsif tg_table_name = 'proposals' then actor := new.proposed_by; go := 'year'; tag := 'proposal-' || new.id;
  else actor := new.id; go := 'chat'; tag := 'member-' || new.id; end if;

  if json_array_length(public._push_targets(new.group_id, actor)) = 0 then return null; end if;
  select name into who from public.members where id = actor;
  select name into grp from public.groups where id = new.group_id;
  if tg_table_name = 'messages' then body := who || ': ' || left(new.text, 140);
  elsif tg_table_name = 'proposals' then body := who || ' predlaga: ' || new.dest_name || ' (' || months[new.month + 1] || ')';
  else body := 'Nov član skupine: ' || who; end if;

  perform net.http_post(
    url := 'https://lfyuwjkamblvlvsfxeru.supabase.co/functions/v1/push',
    headers := jsonb_build_object('Content-Type', 'application/json',
      'x-push-secret', (select value from public.app_config where key = 'push_secret')),
    body := jsonb_build_object('group_id', new.group_id, 'actor', actor,
      'note', jsonb_build_object('title', grp, 'body', body, 'tag', tag, 'go', go)));
  return null;
exception when others then
  raise warning 'push: %', sqlerrm; -- obvestilo ne sme nikoli preprečiti shranjevanja
  return null;
end $$;
revoke execute on function public._notify() from public, anon, authenticated;

create trigger messages_push after insert on public.messages for each row execute function public._notify();
create trigger proposals_push after insert on public.proposals for each row execute function public._notify();
create trigger members_push after insert on public.members for each row execute function public._notify();
