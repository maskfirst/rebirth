-- Starejša sporočila: zadnjih p_limit pred p_before_id, urejena od starejših k novejšim. Samo doda funkcijo.
create function public.get_older_messages(p_token uuid, p_before_id bigint, p_limit int default 100) returns json
language plpgsql stable security definer set search_path = public as $$
declare m public.members := public._member(p_token);
begin
  return (
    select coalesce(json_agg(json_build_object('id', x.id, 'member_id', x.member_id, 'text', x.text,
      'created_at', x.created_at) order by x.id), '[]')
    from (
      select * from public.messages
      where group_id = m.group_id and id < p_before_id
      order by id desc
      limit least(greatest(coalesce(p_limit, 100), 1), 200)
    ) x
  );
end $$;
revoke execute on function public.get_older_messages(uuid, bigint, int) from public;
grant execute on function public.get_older_messages(uuid, bigint, int) to anon, authenticated;
