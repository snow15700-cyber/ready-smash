-- 준비하시고, 스매시! — 109: 🎄📷 소원에 사진 붙이기 (12/13 사용자 확정 '추천대로', docs/dev/xmas.md)
-- ⚠️ 현행 아님(P-06): pingpong_xmas_wishes_list·pingpong_xmas_wish_photo_add → 197번 (고칠 땐 그 번호 파일을)
-- Supabase 대시보드 → SQL Editor에 붙여 넣고 Run. 여러 번 실행해도 괜찮다. 103 다음에.
--
--  · 게임 안 📸 앨범 사진 1장을 소원에 붙임 (선택). 화면이 가로·세로 480px 안으로 줄인 JPEG(data URL)를 보냄 → 따로 표에 (목록은 가볍게, 사진은 누를 때만)
--  · 붙이기: 내 소원 + 단 지 10분 안 + 아직 사진 없음 + 크리스마스 안 끝남 + JPEG 모양 + 16만 자(약 120KB) 아래
--  · 보기: 숨겨지지 않은 소원만 (신고가 모여 숨겨지면 사진도 같이 안 보임) · 관리자는 숨긴 것도 보고, 사진만 지울 수 있음
--  · 함수: pingpong_xmas_wish_photo_add(token, wish_id, photo) · pingpong_xmas_wish_photo(wish_id)
--          pingpong_admin_wish_photo(token, id) · pingpong_admin_wish_photo_delete(token, id, reason)
--          + pingpong_xmas_wishes_list · pingpong_admin_wishes 다시 (has_photo)
--  · 규칙은 src/localServer.js(로컬 가짜 서버)와 같게

-- 1) 사진 표 (소원을 지우면 같이 지워짐)
create table if not exists public.pingpong_xmas_wish_photos (
  wish_id    uuid primary key references public.pingpong_xmas_wishes(id) on delete cascade,
  photo      text not null,
  created_at timestamptz not null default now()
);
alter table public.pingpong_xmas_wish_photos enable row level security;
revoke all on public.pingpong_xmas_wish_photos from anon, authenticated;

-- 2) 소원 목록 (103 그대로 + 📷 has_photo)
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
      case when w.anonymous then '익명의 산타' else w.nickname end as nick,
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
    from pingpong_xmas_wishes w
    where not w.hidden
      and not pingpong__bad_text(w.text)
      and (w.anonymous or not pingpong__bad_nick(w.nickname))
    order by w.created_at desc
    limit 300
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

  return json_build_object('status', 'ok', 'wishes', v_list, 'mine', v_mine, 'ended', pingpong__xmas_ended(),
    'my_today', v_today, 'my_max', pingpong__wish_daily_max(), 'my_wait', v_wait, 'my_hidden', v_hidden, 'my_count', v_count);
end $$;
revoke all on function public.pingpong_xmas_wishes_list(text) from public;
grant execute on function public.pingpong_xmas_wishes_list(text) to anon, authenticated;


-- 3) 사진 붙이기 (내 소원, 단 지 10분 안, 한 번만)
create or replace function public.pingpong_xmas_wish_photo_add(p_token text, p_wish_id uuid, p_photo text) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare
  pl pingpong_players := pingpong__session_player(p_token);
  w pingpong_xmas_wishes;
  ph text := coalesce(p_photo, '');
begin
  if pl.id is null then return json_build_object('status', 'no_session'); end if;
  if pingpong__xmas_ended() then return json_build_object('status', 'ended'); end if;
  if char_length(ph) > 160000 or ph !~ '^data:image/jpeg;base64,[A-Za-z0-9+/]+={0,2}$' then return json_build_object('status', 'bad_photo'); end if;
  select * into w from pingpong_xmas_wishes where id = p_wish_id;
  if w.id is null or w.player_id <> pl.id then return json_build_object('status', 'not_found'); end if;
  if w.created_at < now() - interval '10 minutes' then return json_build_object('status', 'too_late'); end if;
  insert into pingpong_xmas_wish_photos(wish_id, photo) values (w.id, ph) on conflict (wish_id) do nothing;
  if not found then return json_build_object('status', 'already'); end if;
  return json_build_object('status', 'ok', 'wish_id', w.id);
end $$;

-- 4) 사진 보기 (손님도, 숨겨진 소원은 안 보임)
create or replace function public.pingpong_xmas_wish_photo(p_wish_id uuid) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare v text;
begin
  select ph.photo into v from pingpong_xmas_wish_photos ph join pingpong_xmas_wishes w on w.id = ph.wish_id
    where ph.wish_id = p_wish_id and not w.hidden;
  if v is null then return json_build_object('status', 'not_found'); end if;
  return json_build_object('status', 'ok', 'photo', v);
end $$;

-- 5) 관리자: 소원 목록 (103 그대로 + 📷 has_photo)
create or replace function public.pingpong_admin_wishes(p_token text, p_q text, p_hidden_only boolean, p_limit int) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare a pingpong_admins := pingpong__admin_of(p_token); q text := btrim(coalesce(p_q, '')); v json;
begin
  if a.id is null then return json_build_object('status', 'no_admin'); end if;
  select coalesce(json_agg(row_to_json(t)), '[]'::json) into v from (
    select w.id, w.player_id, w.nickname as nick, w.anonymous, w.ornament, w.text, w.likes, w.reports, w.hidden, w.created_at, w.updated_at,
      exists (select 1 from pingpong_xmas_wish_photos ph where ph.wish_id = w.id) as has_photo
    from pingpong_xmas_wishes w
    where (not coalesce(p_hidden_only, false) or w.hidden)
      and (q = '' or w.nickname ilike '%' || q || '%' or w.text ilike '%' || q || '%')
    order by w.created_at desc
    limit least(500, greatest(1, coalesce(p_limit, 200)))
  ) t;
  return json_build_object('status', 'ok', 'rows', v,
    'total', (select count(*) from pingpong_xmas_wishes), 'hidden', (select count(*) from pingpong_xmas_wishes where hidden));
end $$;


-- 6) 관리자: 사진 보기 (숨긴 소원도)
create or replace function public.pingpong_admin_wish_photo(p_token text, p_id uuid) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare a pingpong_admins := pingpong__admin_of(p_token); v text;
begin
  if a.id is null then return json_build_object('status', 'no_admin'); end if;
  select photo into v from pingpong_xmas_wish_photos where wish_id = p_id;
  if v is null then return json_build_object('status', 'not_found'); end if;
  return json_build_object('status', 'ok', 'photo', v);
end $$;

-- 7) 관리자: 사진만 지우기 (글은 그대로, 되돌릴 수 없음)
create or replace function public.pingpong_admin_wish_photo_delete(p_token text, p_id uuid, p_reason text) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare a pingpong_admins := pingpong__admin_of(p_token); w pingpong_xmas_wishes;
begin
  if a.id is null then return json_build_object('status', 'no_admin'); end if;
  if char_length(btrim(coalesce(p_reason, ''))) < 2 then return json_build_object('status', 'need_reason'); end if;
  select * into w from pingpong_xmas_wishes where id = p_id;
  if w.id is null then return json_build_object('status', 'not_found'); end if;
  delete from pingpong_xmas_wish_photos where wish_id = w.id;
  if not found then return json_build_object('status', 'not_found'); end if;
  perform pingpong__admin_write(a.name, 'wish_photo_delete', w.nickname, jsonb_build_object('wish', w.id, 'text', w.text), null, p_reason);
  return json_build_object('status', 'ok');
end $$;

do $$
declare f text;
begin
  foreach f in array array[
    'pingpong_xmas_wishes_list(text)', 'pingpong_xmas_wish_photo_add(text, uuid, text)', 'pingpong_xmas_wish_photo(uuid)',
    'pingpong_admin_wishes(text, text, boolean, int)', 'pingpong_admin_wish_photo(text, uuid)', 'pingpong_admin_wish_photo_delete(text, uuid, text)'
  ] loop
    execute format('revoke all on function public.%s from public', f);
    execute format('grant execute on function public.%s to anon, authenticated', f);
  end loop;
end $$;

-- 확인 (결과: t · t 이면 정상)
select
  to_regclass('public.pingpong_xmas_wish_photos') is not null as photo_table,
  exists (select 1 from pg_proc where proname = 'pingpong_xmas_wish_photo_add') as photo_fn;
