-- 204 ❄️·△ 스매시·감정표현 시리즈 꾸미기 1차 (docs/dev/cosmetics-series.md)
-- ⚠️ 현행 아님(P-06): pingpong__set_of → 207번 (고칠 땐 그 번호 파일을)
-- Supabase 대시보드 → SQL Editor에 붙여 넣고 Run. 여러 번 실행해도 됨. 198·114를 실행해 둔 상태여야 함.
--  · 1차 6종 등록 (char 통):
--    - 이터널 블리자드: body_myth_winter(신화), head_series_winter(전설), acc_series_winter(고급)
--    - 결계 : 삼위일체: body_myth_triangle(신화), head_series_triangle(전설), acc_series_triangle(고급)
--  · 신화 뽑기 통 분리: char 통은 char 신화(신화 몸·신화 감정표현)만, arena 통은 arena 신화(신화 스매시 등)만
--    (보유 시 신화 확률 2% → 0.5% 규칙은 fish·earn 제외 전체 뽑기 신화 기준으로 유지)
--  · 전용 칭호 세트 2종(series_winter, series_triangle): 코인 보너스 0 (kind = 'title', amt = 0), 2피스 ★ / 3피스 ★★ 칭호 해금
--  · 확인: 마지막 줄 done = 'ok 204'

-- 1. 1차 시리즈 꾸미기 6종 등록
insert into public.pingpong_items(id, pool, cat, grade, on_sale) values
  ('body_myth_winter',     'char', 'body', 'myth',   true),
  ('head_series_winter',   'char', 'head', 'legend', true),
  ('acc_series_winter',    'char', 'acc',  'rare',   true),
  ('body_myth_triangle',   'char', 'body', 'myth',   true),
  ('head_series_triangle', 'char', 'head', 'legend', true),
  ('acc_series_triangle',  'char', 'acc',  'rare',   true)
on conflict (id) do update set pool = excluded.pool, cat = excluded.cat, grade = excluded.grade, on_sale = excluded.on_sale;

-- 2. 뽑기 (198 본문 기반, 신화 뽑기 통 분리: pool = p_pool)
create or replace function public.pingpong_gacha(p_token text, p_pool text, p_count int) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare
  pl pingpong_players := pingpong__session_player(p_token);
  cost int := case p_count when 1 then 100 when 10 then 900 end;
  pity_max int := case when p_pool = 'xmas' then 25 else 40 end;
  use_free boolean;
  pity int;
  hit_pity boolean;
  results json[] := array[]::json[];
  g text; r float; it text; dup boolean; got int; i int;
  gained int := 0;
  mr float;   -- 131: 신화 확률 (신화 가진 사람 0.5%, 아니면 2%)
begin
  if pl.id is null then return json_build_object('status', 'no_session'); end if;
  if pingpong__shop_closed() then return json_build_object('status', 'shop_closed'); end if;   -- 96: 🚨 상점 닫기 스위치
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
  mr := case when exists (select 1 from pingpong_inventory v join pingpong_items m on m.id = v.item_id
                          where v.player_id = pl.id and m.grade = 'myth' and m.pool not in ('fish', 'earn')) then 0.005 else 0.02 end;

  for i in 1..p_count loop
    r := random();
    hit_pity := (pity + 1 >= pity_max);   -- 174: 천장 도달 여부 기록
    -- 126: 신화 (일반에서 뺌) — 일반 68 · 고급 25 · 전설 5 · 신화 2. 천장은 '전설 이상'(그때도 신화 확률 그대로)
    -- 131: 신화를 가진 사람은 신화 0.5% → 일반 69.5
    g := case when r < mr then 'myth'
          when hit_pity then 'legend'   -- 92: 천장 N번째 뽑기에서 확정 (예전엔 N+1번째)
          when r < mr + 0.05 then 'legend' when r < mr + 0.30 then 'rare' else 'common' end;
    -- 204: 신화 뽑기 통 분리 — 해당 통(p_pool)에 판매 중인 신화만 출현 (없으면 천장이면 전설, 아니면 일반)
    if g = 'myth' then
      if exists (select 1 from pingpong_items where pool = p_pool and grade = 'myth' and on_sale) then
        select id into it from pingpong_items where pool = p_pool and grade = 'myth' and on_sale order by random() limit 1;
      else
        g := case when hit_pity then 'legend' else 'common' end;
      end if;
    end if;
    if g <> 'myth' and not exists (select 1 from pingpong_items where pool = p_pool and grade = g and on_sale) then
      select grade into g from pingpong_items where pool = p_pool and on_sale
        order by case grade when 'common' then 1 when 'rare' then 2 else 3 end limit 1;
    end if;
    if g <> 'myth' then
      select id into it from pingpong_items where pool = p_pool and grade = g and on_sale order by random() limit 1;
    end if;
    pity := case when g in ('legend', 'myth') then 0 else pity + 1 end;
    if g = 'myth' then mr := 0.005; end if;   -- 131: 이번 10연 안에서도 다음 뽑기부터 0.5%
    insert into pingpong_inventory(player_id, item_id) values (pl.id, it) on conflict do nothing;
    dup := not found;
    got := case when dup then case g when 'common' then 2 when 'rare' then 6 when 'legend' then 30 else 60 end else 0 end;
    gained := gained + got;
    insert into pingpong_gacha_log(player_id, pool, item_id, grade, is_dup, used_free, pity_hit)
      values (pl.id, p_pool, it, g, dup, use_free, hit_pity);   -- 174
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

-- 3. 세트 찾기 (114 본문 + 1차 시리즈 전용 칭호 세트 2종, 코인 보너스 0)
create or replace function public.pingpong__set_of(e jsonb)
returns table(set_id text, kind text, amount int, full boolean, label text)
language sql immutable set search_path = public as $$
  select s.id, s.kind, s.amt * case when e->>s.cat = s.third then 2 else 1 end, coalesce(e->>s.cat = s.third, false),
         '✨ 세트 「' || s.nm || '」' || case when e->>s.cat = s.third then ' 완전' else '' end
    from (values
      ('korea',           'head', 'head_band',            'body_uniform',       'face',   'face_glare',          'win',     15, '국가대표'),
      ('chef',            'head', 'head_chef',            'body_apron',         'paddle', 'paddle_pan',          'perfect', 25, '오늘의 셰프'),
      ('safety',          'head', 'head_hardhat',         'body_vest',          'face',   'face_sweat',          'lose',     8, '안전제일'),
      ('vacation',        'head', 'head_straw',           'body_hawaii',        'face',   'face_happy',          'coin',    25, '휴가 중'),
      ('exam',            'head', 'head_pass',            'body_padding',       'paddle', 'paddle_book',         'rally',   15, '수험생'),
      ('hiker',           'head', 'head_hiking',          'body_hiking',        'face',   'face_mustache',       'streak',  15, '등산왕'),
      ('granny',          'head', 'head_scarf',           'body_monpe',         'paddle', 'paddle_scoop',        'daily',   15, '동네 할매'),
      ('sleepy',          'head', 'head_nightcap',        'body_starpj',        'face',   'face_sleepy',         'ai',      15, '꿀잠'),
      ('knight',          'head', 'head_helm',            'body_knight',        'paddle', 'paddle_board',        'win',     15, '원탁의 기사'),
      ('hero',            'acc',  'head_mask',            'body_cape',          'paddle', 'paddle_hammer',       'win',     15, '동네 히어로'),
      ('bear',            'head', 'head_bear',            'body_bear',          'paddle', 'paddle_duck',         'mission', 15, '곰돌이'),
      ('xmastree',        'head', 'head_xmas_star',       'body_xmas_tree',     'paddle', 'paddle_xmas_gift',    'daily',   15, '인간 트리'),
      ('series_winter',   'head', 'head_series_winter',   'body_myth_winter',   'acc',    'acc_series_winter',   'title',    0, '이터널 블리자드'),
      ('series_triangle', 'head', 'head_series_triangle', 'body_myth_triangle', 'acc',    'acc_series_triangle', 'title',    0, '결계 : 삼위일체')
    ) as s(id, hcat, head, body, cat, third, kind, amt, nm)
   where e->>s.hcat = s.head and e->>'body' = s.body
   limit 1
$$;
revoke all on function public.pingpong__set_of(jsonb) from public, anon, authenticated;

-- 4. 전용 칭호 업적 4종 등록 (src/achievements.js와 같게)
insert into public.pingpong_ach(id, grade) values
  ('set_series_winter', 1),
  ('setfull_series_winter', 2),
  ('set_series_triangle', 1),
  ('setfull_series_triangle', 2)
on conflict (id) do update set grade = excluded.grade;

select 'ok 204' as done;
