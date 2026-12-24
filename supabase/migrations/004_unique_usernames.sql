-- Uporabniško ime je edinstveno v celi aplikaciji (velike/male črke in odvečni presledki ne štejejo)
create unique index profiles_name_key on public.profiles (lower(name));

create function public._clean_name(p_name text) returns text
language plpgsql immutable set search_path = public as $$
declare n text := left(trim(regexp_replace(normalize(coalesce(p_name, ''), NFKC), '\s+', ' ', 'g')), 40);
begin
  n := trim(n);
  if n = '' then raise exception 'name_required'; end if;
  return n;
end $$;
revoke execute on function public._clean_name(text) from public, anon, authenticated;

create or replace function public.profile_create(p_name text) returns json
language plpgsql volatile security definer set search_path = public as $$
declare
  alphabet constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  b bytea := extensions.gen_random_bytes(16);
  c text := '';
  r public.profiles;
begin
  for i in 0..15 loop
    c := c || substr(alphabet, 1 + (get_byte(b, i) % 32), 1);
  end loop;
  insert into public.profiles (name, code_hash) values (public._clean_name(p_name), public._hash_code(c)) returning * into r;
  return json_build_object('id', r.id, 'name', r.name, 'code', c);
exception when unique_violation then raise exception 'name_taken';
end $$;

drop function public.profile_rename(text, text);
create function public.profile_rename(p_profile text, p_name text) returns text
language plpgsql volatile security definer set search_path = public as $$
declare r public.profiles := public._profile(p_profile); n text := public._clean_name(p_name);
begin
  update public.profiles set name = n where id = r.id;
  update public.members set name = n where profile_id = r.id;
  return n;
exception when unique_violation then raise exception 'name_taken';
end $$;
revoke execute on function public.profile_rename(text, text) from public;
grant execute on function public.profile_rename(text, text) to anon, authenticated;
