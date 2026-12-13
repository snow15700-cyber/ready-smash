-- 79 🎄 연말(크리스마스) 광장 트리 소원 달기·보기·공감 (docs/dev/xmas.md 2단계)
-- ⚠️ 현행 아님(P-06, 이 파일 함수는 모두 뒤 파일이 다시 만듦 — 표·데이터만 여기서): pingpong_xmas_wish_like → 90번 / pingpong_xmas_wish_save → 103번 / pingpong_xmas_wishes_list → 109번 (고칠 땐 그 번호 파일을)
-- 여러 번 실행해도 안전. 01_accounts.sql · 06_shop.sql 뒤 언제든 실행.
--
-- 표:
--   · pingpong_xmas_wishes     — 1인 1소원 (수정 가능, 최대 60자, 오너먼트 4종, 익명 여부)
--   · pingpong_xmas_wish_likes — 소원별 중복 공감 방지
--   · pingpong_xmas_config     — 6단계 보상 배정용 설정 (wish_reward_item_id 기본 null)
-- 함수 (anon·authenticated 호출 가능, 표는 RLS로 잠금):
--   · pingpong_xmas_wishes_list(p_token)
--   · pingpong_xmas_wish_save(p_token, p_text, p_ornament, p_anonymous)
--   · pingpong_xmas_wish_like(p_token, p_wish_id)

create table if not exists public.pingpong_xmas_wishes (
  id         uuid primary key default gen_random_uuid(),
  player_id  uuid not null unique references public.pingpong_players(id) on delete cascade,
  nickname   text not null,
  anonymous  boolean not null default false,
  ornament   text not null default 'ball' check (ornament in ('ball', 'star', 'cane', 'gift')),
  text       text not null check (char_length(text) between 1 and 60),
  likes      int not null default 0,
  rewarded   boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists pingpong_xmas_wishes_updated on public.pingpong_xmas_wishes(updated_at desc);

create table if not exists public.pingpong_xmas_wish_likes (
  wish_id    uuid not null references public.pingpong_xmas_wishes(id) on delete cascade,
  player_id  uuid not null references public.pingpong_players(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (wish_id, player_id)
);

create table if not exists public.pingpong_xmas_config (
  key   text primary key,
  value text
);
insert into public.pingpong_xmas_config(key, value) values ('wish_reward_item_id', null)
  on conflict (key) do nothing;

alter table public.pingpong_xmas_wishes enable row level security;
alter table public.pingpong_xmas_wish_likes enable row level security;
alter table public.pingpong_xmas_config enable row level security;
revoke all on public.pingpong_xmas_wishes from anon, authenticated;
revoke all on public.pingpong_xmas_wish_likes from anon, authenticated;
revoke all on public.pingpong_xmas_config from anon, authenticated;

-- 1) 소원 목록 조회 (손님도 볼 수 있음 — p_token null/빈 문자열 허용)
create or replace function public.pingpong_xmas_wishes_list(p_token text default null) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare
  pl pingpong_players := case when coalesce(p_token, '') <> '' then pingpong__session_player(p_token) else null end;
  v_list json;
  v_mine json;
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
      w.updated_at
    from pingpong_xmas_wishes w
    order by w.updated_at desc
    limit 200
  ) t;

  if pl.id is not null then
    select row_to_json(m) into v_mine
    from (
      select id, ornament, text, anonymous, likes, updated_at
      from pingpong_xmas_wishes
      where player_id = pl.id
    ) m;
  end if;

  return json_build_object('status', 'ok', 'wishes', v_list, 'mine', v_mine);
end $$;

-- 2) 내 소원 달기 / 수정 (1인 1개, 손님 불가)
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
  v_ex pingpong_xmas_wishes;
  v_row pingpong_xmas_wishes;
  v_is_new boolean;
  v_reward_cfg text;
  v_reward text := null;
  v_liked boolean := false;
begin
  if pl.id is null then return json_build_object('status', 'no_session'); end if;
  v_text := btrim(regexp_replace(coalesce(p_text, ''), E'[\\r\\n\\t]+', ' ', 'g'));
  if char_length(v_text) < 1 then return json_build_object('status', 'empty'); end if;
  if char_length(v_text) > 60 then return json_build_object('status', 'too_long'); end if;
  v_orn := case when p_ornament in ('ball', 'star', 'cane', 'gift') then p_ornament else 'ball' end;

  select * into v_ex from pingpong_xmas_wishes where player_id = pl.id;
  v_is_new := (v_ex.id is null);

  insert into pingpong_xmas_wishes(player_id, nickname, anonymous, ornament, text)
  values (pl.id, pl.nick, v_anon, v_orn, v_text)
  on conflict (player_id) do update set
    nickname = excluded.nickname,
    anonymous = excluded.anonymous,
    ornament = excluded.ornament,
    text = excluded.text,
    updated_at = now()
  returning * into v_row;

  -- 첫 소원 보상 훅 (6단계에서 pingpong_xmas_config.wish_reward_item_id 설정 시 자동 지급)
  if not v_row.rewarded then
    select value into v_reward_cfg from pingpong_xmas_config where key = 'wish_reward_item_id';
    if v_reward_cfg is not null and exists (select 1 from pingpong_items where id = v_reward_cfg) then
      insert into pingpong_inventory(player_id, item_id) values (pl.id, v_reward_cfg) on conflict do nothing;
      update pingpong_xmas_wishes set rewarded = true where id = v_row.id;
      v_reward := v_reward_cfg;
    end if;
  end if;

  select exists (select 1 from pingpong_xmas_wish_likes where wish_id = v_row.id and player_id = pl.id) into v_liked;

  return json_build_object(
    'status', 'ok',
    'is_new', v_is_new,
    'reward', v_reward,
    'wish', json_build_object(
      'id', v_row.id,
      'nick', case when v_row.anonymous then '익명의 산타' else v_row.nickname end,
      'anonymous', v_row.anonymous,
      'ornament', v_row.ornament,
      'text', v_row.text,
      'likes', v_row.likes,
      'liked', v_liked,
      'is_mine', true,
      'updated_at', v_row.updated_at
    )
  );
end $$;

-- 3) 소원 공감(❤️) 토글 (로그인 필요)
create or replace function public.pingpong_xmas_wish_like(p_token text, p_wish_id uuid) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare
  pl pingpong_players := pingpong__session_player(p_token);
  v_liked boolean;
  v_likes int;
begin
  if pl.id is null then return json_build_object('status', 'no_session'); end if;
  if p_wish_id is null or not exists (select 1 from pingpong_xmas_wishes where id = p_wish_id) then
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

revoke all on function public.pingpong_xmas_wishes_list(text) from public;
revoke all on function public.pingpong_xmas_wish_save(text, text, text, boolean) from public;
revoke all on function public.pingpong_xmas_wish_like(text, uuid) from public;
grant execute on function public.pingpong_xmas_wishes_list(text) to anon, authenticated;
grant execute on function public.pingpong_xmas_wish_save(text, text, text, boolean) to anon, authenticated;
grant execute on function public.pingpong_xmas_wish_like(text, uuid) to anon, authenticated;
