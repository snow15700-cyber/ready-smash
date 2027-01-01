-- 준비하시고, 스매시! — 197: 🌟 소원 별자리 — 크리스마스가 끝난 뒤에도 소원 쓰기·공감 계속 (1/1 사용자 확정, docs/dev/stars.md)
-- Supabase 대시보드 → SQL Editor에 붙여 넣고 Run. 여러 번 실행해도 괜찮다. 90·100·103·109를 다시 실행하면 이것도 다시.
--
--  · 소원 저장·공감·사진 붙이기: '크리스마스 끝남'(xmas_end) 검사를 뺌 → 언제나 됨. 선물 상자·연말 미션은 닫힌 그대로
--  · 첫 소원 선물(눈 오는 밤)은 크리스마스로 끝 → 이제 안 줌 (받은 것은 그대로)
--  · 목록: 300개 → 1,000개까지 · no = 처음부터 센 소원 번호(숨긴 것까지 셈 → 별자리에서 별 자리가 안 밀림) · '익명의 산타' → '익명'
--  · 하루 5개 · 30초 간격 · 금칙어 · 신고 3명이면 숨김 · 사진 규칙은 그대로. 표는 안 바꿈
--  · 규칙은 src/localServer.js(로컬 가짜 서버)와 같게

-- 1) 소원 쓰기 (103에서 끝남 검사·첫 선물을 뺌)
create or replace function public.pingpong_xmas_wish_save(
  p_token text,
  p_text text,
  p_ornament text default 'ball',
  p_anonymous boolean default false
) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare
  pl pingpong_players := pingpong__session_player(p_token);
  v_text text;
  v_orn text;
  v_anon boolean := coalesce(p_anonymous, false);
  v_row pingpong_xmas_wishes;
  v_today date := (now() at time zone 'Asia/Seoul')::date;
  v_max int := pingpong__wish_daily_max();
  v_n int;
  v_last timestamptz;
  v_no int;
begin
  if pl.id is null then return json_build_object('status', 'no_session'); end if;
  v_text := btrim(regexp_replace(coalesce(p_text, ''), E'[\\r\\n\\t]+', ' ', 'g'));
  if char_length(v_text) < 1 then return json_build_object('status', 'empty'); end if;
  if char_length(v_text) > 60 then return json_build_object('status', 'too_long'); end if;
  if pingpong__bad_text(v_text) then return json_build_object('status', 'bad_text'); end if;
  v_orn := case when p_ornament in ('ball', 'star', 'cane', 'gift') then p_ornament else 'ball' end;

  -- 같은 사람이 동시에 여러 번 눌러도 개수는 한 번씩 (행 잠금)
  select * into pl from pingpong_players where id = pl.id for update;
  select count(*)::int, max(created_at) into v_n, v_last from pingpong_xmas_wishes
    where player_id = pl.id and (created_at at time zone 'Asia/Seoul')::date = v_today;
  if v_n >= v_max then return json_build_object('status', 'limit', 'max', v_max, 'today', v_n); end if;
  select max(created_at) into v_last from pingpong_xmas_wishes where player_id = pl.id;
  if v_last is not null and v_last > now() - interval '30 seconds' then
    return json_build_object('status', 'wait', 'wait', ceil(extract(epoch from v_last + interval '30 seconds' - now()))::int);
  end if;

  insert into pingpong_xmas_wishes(player_id, nickname, anonymous, ornament, text)
  values (pl.id, pl.nick, v_anon, v_orn, v_text)
  returning * into v_row;

  select count(*)::int into v_no from pingpong_xmas_wishes where (created_at, id) <= (v_row.created_at, v_row.id);

  return json_build_object(
    'status', 'ok',
    'is_new', true,
    'reward', null,
    'reward_owned', false,
    'reward_coins', 0,
    'today', v_n + 1,
    'max', v_max,
    'player', pingpong__player_json(pl),
    'wish', json_build_object(
      'id', v_row.id,
      'no', v_no,
      'nick', case when v_row.anonymous then '익명' else v_row.nickname end,
      'anonymous', v_row.anonymous,
      'ornament', v_row.ornament,
      'text', v_row.text,
      'likes', 0,
      'liked', false,
      'is_mine', true,
      'updated_at', v_row.updated_at
    )
  );
end $$;

-- 2) 공감 (90에서 끝남 검사를 뺌 · 숨긴 소원은 못 누름)
create or replace function public.pingpong_xmas_wish_like(p_token text, p_wish_id uuid) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare
  pl pingpong_players := pingpong__session_player(p_token);
  v_liked boolean;
  v_likes int;
begin
  if pl.id is null then return json_build_object('status', 'no_session'); end if;
  if p_wish_id is null or not exists (select 1 from pingpong_xmas_wishes where id = p_wish_id and not hidden) then
    return json_build_object('status', 'not_found');
  end if;

  if exists (select 1 from pingpong_xmas_wish_likes where wish_id = p_wish_id and player_id = pl.id) then
    delete from pingpong_xmas_wish_likes where wish_id = p_wish_id and player_id = pl.id;
    v_liked := false;
  else
    insert into pingpong_xmas_wish_likes(wish_id, player_id) values (p_wish_id, pl.id) on conflict do nothing;
    v_liked := true;
  end if;

  select count(*)::int into v_likes from pingpong_xmas_wish_likes where wish_id = p_wish_id;
  update pingpong_xmas_wishes set likes = v_likes where id = p_wish_id;

  return json_build_object('status', 'ok', 'wish_id', p_wish_id, 'liked', v_liked, 'likes', v_likes);
end $$;

-- 3) 사진 붙이기 (109에서 끝남 검사를 뺌)
create or replace function public.pingpong_xmas_wish_photo_add(p_token text, p_wish_id uuid, p_photo text) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare
  pl pingpong_players := pingpong__session_player(p_token);
  w pingpong_xmas_wishes;
  ph text := coalesce(p_photo, '');
begin
  if pl.id is null then return json_build_object('status', 'no_session'); end if;
  if char_length(ph) > 160000 or ph !~ '^data:image/jpeg;base64,[A-Za-z0-9+/]+={0,2}$' then return json_build_object('status', 'bad_photo'); end if;
  select * into w from pingpong_xmas_wishes where id = p_wish_id;
  if w.id is null or w.player_id <> pl.id then return json_build_object('status', 'not_found'); end if;
  if w.created_at < now() - interval '10 minutes' then return json_build_object('status', 'too_late'); end if;
  insert into pingpong_xmas_wish_photos(wish_id, photo) values (w.id, ph) on conflict (wish_id) do nothing;
  if not found then return json_build_object('status', 'already'); end if;
  return json_build_object('status', 'ok', 'wish_id', w.id);
end $$;

-- 4) 목록
create or replace function public.pingpong_xmas_wishes_list(p_token text default null) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare
  pl pingpong_players := case when coalesce(p_token, '') <> '' then pingpong__session_player(p_token) else null end;
  v_list json;
  v_mine json;
  v_today int := 0;
  v_count int := 0;
  v_hidden int := 0;
  v_wait int := 0;
  v_last timestamptz;
begin
  select coalesce(json_agg(row_to_json(t)), '[]'::json) into v_list
  from (
    select
      w.id,
      w.no,
      case when w.anonymous then '익명' else w.nickname end as nick,
      w.anonymous,
      w.ornament,
      w.text,
      w.likes,
      (pl.id is not null and exists (
        select 1 from pingpong_xmas_wish_likes l where l.wish_id = w.id and l.player_id = pl.id
      )) as liked,
      (pl.id is not null and w.player_id = pl.id) as is_mine,
      (pl.id is not null and exists (
        select 1 from pingpong_xmas_wish_reports r where r.wish_id = w.id and r.player_id = pl.id
      )) as reported,
      exists (select 1 from pingpong_xmas_wish_photos ph where ph.wish_id = w.id) as has_photo,
      w.updated_at
    from (select x.*, row_number() over (order by x.created_at, x.id)::int as no from pingpong_xmas_wishes x) w
    where not w.hidden
      and not pingpong__bad_text(w.text)
      and (w.anonymous or not pingpong__bad_nick(w.nickname))
    order by w.created_at desc
    limit 1000
  ) t;

  if pl.id is not null then
    select row_to_json(m) into v_mine
    from (
      select id, ornament, text, anonymous, likes, hidden, updated_at
      from pingpong_xmas_wishes where player_id = pl.id order by created_at desc limit 1
    ) m;
    select count(*)::int, count(*) filter (where hidden)::int, max(created_at)
      into v_count, v_hidden, v_last from pingpong_xmas_wishes where player_id = pl.id;
    select count(*)::int into v_today from pingpong_xmas_wishes
      where player_id = pl.id and (created_at at time zone 'Asia/Seoul')::date = (now() at time zone 'Asia/Seoul')::date;
    if v_last is not null and v_last > now() - interval '30 seconds' then
      v_wait := ceil(extract(epoch from v_last + interval '30 seconds' - now()))::int;
    end if;
  end if;

  return json_build_object('status', 'ok', 'wishes', v_list, 'mine', v_mine, 'ended', false,
    'my_today', v_today, 'my_max', pingpong__wish_daily_max(), 'my_wait', v_wait, 'my_hidden', v_hidden, 'my_count', v_count);
end $$;

revoke all on function public.pingpong_xmas_wish_save(text, text, text, boolean) from public;
grant execute on function public.pingpong_xmas_wish_save(text, text, text, boolean) to anon, authenticated;
revoke all on function public.pingpong_xmas_wish_like(text, uuid) from public;
grant execute on function public.pingpong_xmas_wish_like(text, uuid) to anon, authenticated;
revoke all on function public.pingpong_xmas_wish_photo_add(text, uuid, text) from public;
grant execute on function public.pingpong_xmas_wish_photo_add(text, uuid, text) to anon, authenticated;
revoke all on function public.pingpong_xmas_wishes_list(text) from public;
grant execute on function public.pingpong_xmas_wishes_list(text) to anon, authenticated;

-- 확인: 소원 수 · 끝남(false면 정상)
select (select count(*) from public.pingpong_xmas_wishes) as 소원, (public.pingpong_xmas_wishes_list(null)->>'ended') as 끝남;
