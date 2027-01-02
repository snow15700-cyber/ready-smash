-- 준비하시고, 스매시! — 81: 🎄 연말 4단계(1조각) 크리스마스 전용 뽑기 통 + 악세사리(acc) 첫 3종
-- ⚠️ 현행 아님(P-06, 이 파일 함수는 모두 뒤 파일이 다시 만듦 — 표·데이터만 여기서): pingpong__shop_json → 198번 / pingpong_gacha → 204번 (고칠 땐 그 번호 파일을)
-- Supabase 대시보드 → SQL Editor에 붙여 넣고 Run. 여러 번 실행해도 안전합니다.
--
-- 확정 규칙 (docs/dev/xmas.md 4-2):
--  · 뽑기 통 'xmas' 추가 (캐릭터 + 경기장 + 감정표현 통합)
--  · 1회 100코인 / 10회 900코인 · 중복 조각(일반 2 / 고급 6 / 전설 30) · 무료 뽑기(free_pulls) 사용 가능
--  · 전설 천장: 'xmas' 통은 25회 (기존 'char'·'arena'는 40회 유지)
--  · 한정 아이템은 기본 on_sale = false로 등록 → 오픈/테스트 시 파일 맨 아래 한 줄로 열기

-- 1. pingpong_items.pool 제약에 'xmas' 허용
alter table public.pingpong_items drop constraint if exists pingpong_items_pool_check;
alter table public.pingpong_items
  add constraint pingpong_items_pool_check check (pool in ('char', 'arena', 'xmas', 'fish', 'earn')); -- fish = 165 🎣 (다시 실행해도 안 막히게)

-- 2. 크리스마스 통 천장 카운터 추가
alter table public.pingpong_players
  add column if not exists pity_xmas int not null default 0;

-- 3. 상점 정보 JSON에 pity.xmas 포함
create or replace function public.pingpong__shop_json(p public.pingpong_players) returns json
language sql stable security definer set search_path = public as $$
  select json_build_object('status', 'ok', 'player', pingpong__player_json(p),
    'owned', coalesce((select json_agg(item_id) from pingpong_inventory where player_id = p.id), '[]'::json),
    'pity', json_build_object('char', p.pity_char, 'arena', p.pity_arena, 'xmas', p.pity_xmas),
    'free', p.free_pulls)
$$;
revoke all on function public.pingpong__shop_json(public.pingpong_players) from public, anon, authenticated;

-- 4. 뽑기 함수: 'xmas' 통 + 천장 25회 지원 (무료 뽑기 사용 가능)
create or replace function public.pingpong_gacha(p_token text, p_pool text, p_count int) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare
  pl pingpong_players := pingpong__session_player(p_token);
  cost int := case p_count when 1 then 100 when 10 then 900 end;
  pity_max int := case when p_pool = 'xmas' then 25 else 40 end;
  use_free boolean;
  pity int;
  results json[] := array[]::json[];
  g text; r float; it text; dup boolean; got int; i int;
  gained int := 0;
begin
  if pl.id is null then return json_build_object('status', 'no_session'); end if;
  if p_pool not in ('char', 'arena', 'xmas') or cost is null then return json_build_object('status', 'bad'); end if;
  if not exists (select 1 from pingpong_items where pool = p_pool and on_sale) then
    return json_build_object('status', 'empty');
  end if;
  -- 일반 아이템이 없으면 잠시 닫힘
  if not exists (select 1 from pingpong_items where pool = p_pool and grade = 'common' and on_sale) then
    return json_build_object('status', 'closed');
  end if;
  select * into pl from pingpong_players where id = pl.id for update;
  use_free := pl.free_pulls >= p_count;
  if use_free then cost := 0; end if;
  if pl.coins < cost then return json_build_object('status', 'no_coins'); end if;
  pity := case p_pool when 'char' then pl.pity_char when 'arena' then pl.pity_arena else pl.pity_xmas end;

  for i in 1..p_count loop
    r := random();
    g := case when pity >= pity_max then 'legend' when r < 0.05 then 'legend' when r < 0.30 then 'rare' else 'common' end;
    if not exists (select 1 from pingpong_items where pool = p_pool and grade = g and on_sale) then
      select grade into g from pingpong_items where pool = p_pool and on_sale
        order by case grade when 'common' then 1 when 'rare' then 2 else 3 end limit 1;
    end if;
    select id into it from pingpong_items where pool = p_pool and grade = g and on_sale order by random() limit 1;
    pity := case when g = 'legend' then 0 else pity + 1 end;
    insert into pingpong_inventory(player_id, item_id) values (pl.id, it) on conflict do nothing;
    dup := not found;
    got := case when dup then case g when 'common' then 2 when 'rare' then 6 else 30 end else 0 end;
    gained := gained + got;
    results := results || json_build_object('item', it, 'grade', g, 'dup', dup, 'pieces', got);
  end loop;

  update pingpong_players set
    coins = coins - cost, pieces = pieces + gained,
    free_pulls = free_pulls - case when use_free then p_count else 0 end,
    pity_char  = case when p_pool = 'char'  then pity else pity_char end,
    pity_arena = case when p_pool = 'arena' then pity else pity_arena end,
    pity_xmas  = case when p_pool = 'xmas'  then pity else pity_xmas end
  where id = pl.id returning * into pl;
  return (pingpong__shop_json(pl)::jsonb || jsonb_build_object('results', array_to_json(results), 'used_free', use_free))::json;
end $$;

revoke all on function public.pingpong_gacha(text, text, int) from public;
grant execute on function public.pingpong_gacha(text, text, int) to anon, authenticated;

-- 5. 크리스마스 한정 아이템 등록 (on_sale = false, 다시 실행해도 기존 on_sale 유지)
insert into public.pingpong_items(id, pool, cat, grade, on_sale) values
  -- 악세사리 3종
  ('acc_xmas_nose',     'xmas', 'acc',  'common', false),
  ('acc_xmas_holly',    'xmas', 'acc',  'common', false),
  ('acc_xmas_beard',    'xmas', 'acc',  'rare',   false),
  -- 얼굴 1종
  ('face_xmas_snowman', 'xmas', 'face', 'rare',   false),
  -- 머리 5종
  ('head_xmas_santa',   'xmas', 'head', 'common', false),
  ('head_xmas_muff',    'xmas', 'head', 'common', false),
  ('head_xmas_antler',  'xmas', 'head', 'rare',   false),
  ('head_xmas_treecone','xmas', 'head', 'rare',   false),
  ('head_xmas_crown',   'xmas', 'head', 'legend', false),
  -- 몸 6종
  ('body_xmas_knit',    'xmas', 'body', 'common', false),
  ('body_xmas_knit2',   'xmas', 'body', 'common', false),
  ('body_xmas_santa',   'xmas', 'body', 'rare',   false),
  ('body_xmas_ginger',  'xmas', 'body', 'rare',   false),
  ('body_xmas_snowman',  'xmas', 'body',   'rare',   false),
  ('body_xmas_tree',     'xmas', 'body',   'legend', false),
  -- 탁구채 5종
  ('paddle_xmas_check',  'xmas', 'paddle', 'common', false),
  ('paddle_xmas_flake',  'xmas', 'paddle', 'common', false),
  ('paddle_xmas_ginger', 'xmas', 'paddle', 'rare',   false),
  ('paddle_xmas_cane',   'xmas', 'paddle', 'legend', false),
  ('paddle_xmas_gift',   'xmas', 'paddle', 'legend', false),
  -- 탁구공 4종
  ('ball_xmas_ballcandy','xmas', 'ball',   'common', false),
  ('ball_xmas_bauble',   'xmas', 'ball',   'rare',   false),
  ('ball_xmas_deernose', 'xmas', 'ball',   'rare',   false),
  ('ball_xmas_snow',     'xmas', 'ball',   'legend', false),
  -- 탁구대 4종
  ('table_xmas_gift',    'xmas', 'table',  'common', false),
  ('table_xmas_snow',    'xmas', 'table',  'rare',   false),
  ('table_xmas_ginger',  'xmas', 'table',  'legend', false),
  ('table_xmas_sled',    'xmas', 'table',  'legend', false),
  -- 배경 1종
  ('bg_snow',            'xmas', 'bg',     'legend', false),
  -- 감정표현 3종
  ('emote_xmas_gift',    'xmas', 'emote',  'common', false),
  ('emote_xmas_snowman', 'xmas', 'emote',  'rare',   false),
  ('emote_xmas_santa',   'xmas', 'emote',  'legend', false)
on conflict (id) do update set pool = excluded.pool, cat = excluded.cat, grade = excluded.grade;

-- ───────── 운영자용 (오픈 날 / 종료 날) ─────────
-- 오픈: update public.pingpong_items set on_sale = true  where pool = 'xmas';
-- 종료: update public.pingpong_items set on_sale = false where pool = 'xmas';
