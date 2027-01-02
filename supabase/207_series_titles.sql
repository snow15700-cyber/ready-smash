-- 207 🧩 신화 시리즈 2차 꾸미기 15종 + 시리즈 칭호 24개 (docs/dev/cosmetics-series.md 6장)
-- Supabase 대시보드 → SQL Editor에 붙여 넣고 Run. 여러 번 실행해도 됨. 204·205·206 다음에.
--  · ⚠️ 새 화면이 main에 올라간 것을 확인한 뒤에 (먼저 실행하면 옛 화면이 모르는 아이템이 캐릭터 뽑기에서 나옴)
--  · 2차 15종(천뢰일섬·하이눈 매그넘·고양이 토스 !·네온 러시·별의 심판의 몸·머리·악세사리)을 캐릭터 통에 넣고 판매
--  · 세트 5개 더: ★ 머리 + 몸 · ★★ + 악세사리 (코인 보너스 없음)
--  · ★★★ 시리즈 완성 8개: 그 시리즈 아이템을 아무거나 5개 가지면 (안 입어도 됨, 서버가 가진 아이템을 셈)
--  · 이미 가진 아이템·코인·칭호는 안 건드림. 204를 다시 실행하면 207도 다시 (pingpong__set_of)
--  · 확인: 마지막 줄 done = 'ok 207', items 15, titles 18

-- 1. 2차 시리즈 꾸미기 15종 (다시 실행해도 관리자가 끈 판매는 안 켜짐)
insert into public.pingpong_items(id, pool, cat, grade, on_sale) values
  ('body_series_samurai', 'char', 'body', 'legend', true),
  ('head_series_samurai', 'char', 'head', 'legend', true),
  ('acc_series_samurai', 'char', 'acc', 'legend', true),
  ('body_series_western', 'char', 'body', 'legend', true),
  ('head_series_western', 'char', 'head', 'rare', true),
  ('acc_series_western', 'char', 'acc', 'rare', true),
  ('body_series_fishing', 'char', 'body', 'legend', true),
  ('head_series_fishing', 'char', 'head', 'rare', true),
  ('acc_series_fishing', 'char', 'acc', 'legend', true),
  ('body_series_neon', 'char', 'body', 'legend', true),
  ('head_series_neon', 'char', 'head', 'rare', true),
  ('acc_series_neon', 'char', 'acc', 'legend', true),
  ('body_series_meteor', 'char', 'body', 'legend', true),
  ('head_series_meteor', 'char', 'head', 'legend', true),
  ('acc_series_meteor', 'char', 'acc', 'legend', true)
on conflict (id) do update set pool = excluded.pool, cat = excluded.cat, grade = excluded.grade;

-- 2. 세트 찾기 (204 본문 + 2차 시리즈 5개)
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
      ('series_triangle', 'head', 'head_series_triangle', 'body_myth_triangle', 'acc',    'acc_series_triangle', 'title',    0, '결계 : 삼위일체'),
      ('series_samurai', 'head', 'head_series_samurai', 'body_series_samurai', 'acc', 'acc_series_samurai', 'title', 0, '천뢰일섬'),
      ('series_western', 'head', 'head_series_western', 'body_series_western', 'acc', 'acc_series_western', 'title', 0, '하이눈 매그넘'),
      ('series_fishing', 'head', 'head_series_fishing', 'body_series_fishing', 'acc', 'acc_series_fishing', 'title', 0, '고양이 토스 !'),
      ('series_neon', 'head', 'head_series_neon', 'body_series_neon', 'acc', 'acc_series_neon', 'title', 0, '네온 러시'),
      ('series_meteor', 'head', 'head_series_meteor', 'body_series_meteor', 'acc', 'acc_series_meteor', 'title', 0, '별의 심판')
    ) as s(id, hcat, head, body, cat, third, kind, amt, nm)
   where e->>s.hcat = s.head and e->>'body' = s.body
   limit 1
$$;
revoke all on function public.pingpong__set_of(jsonb) from public, anon, authenticated;

-- 3. 시리즈 완성: 가진 아이템이 5개 넘는 시리즈 (src/sets.js SERIES와 같게)
create or replace function public.pingpong__series_done(p_id uuid) returns text[]
language sql stable security definer set search_path = public, extensions as $$
  select coalesce(array_agg('done_series_' || s.k), array[]::text[]) from (values
    ('winter', array['smash_winter', 'emote_myth_winter', 'body_myth_winter', 'head_series_winter', 'acc_series_winter']),
    ('triangle', array['smash_triangle', 'emote_myth_triangle', 'body_myth_triangle', 'head_series_triangle', 'acc_series_triangle']),
    ('samurai', array['smash_samurai', 'paddle_katana', 'emote_myth_samurai', 'body_series_samurai', 'head_series_samurai', 'acc_series_samurai']),
    ('western', array['smash_western', 'paddle_revolver', 'emote_myth_western', 'body_series_western', 'head_series_western', 'acc_series_western']),
    ('bakery', array['smash_bakery', 'paddle_pan', 'emote_myth_bakery', 'body_apron', 'head_chef']),
    ('fishing', array['smash_fishing', 'emote_myth_fishing', 'body_series_fishing', 'head_series_fishing', 'acc_series_fishing']),
    ('neon', array['smash_neon', 'paddle_keytar', 'emote_myth_neon', 'body_series_neon', 'head_series_neon', 'acc_series_neon']),
    ('meteor', array['smash_meteor', 'paddle_gauntlet', 'emote_myth_meteor', 'body_series_meteor', 'head_series_meteor', 'acc_series_meteor'])
  ) as s(k, items)
  where (select count(*) from pingpong_inventory v where v.player_id = p_id and v.item_id = any(s.items)) >= 5
$$;
revoke all on function public.pingpong__series_done(uuid) from public, anon, authenticated;

-- 4. 업적 등록 (src/achievements.js와 같게)
insert into public.pingpong_ach(id, grade) values
  ('set_series_samurai', 1), ('setfull_series_samurai', 2),
  ('set_series_western', 1), ('setfull_series_western', 2),
  ('set_series_fishing', 1), ('setfull_series_fishing', 2),
  ('set_series_neon', 1), ('setfull_series_neon', 2),
  ('set_series_meteor', 1), ('setfull_series_meteor', 2),
  ('done_series_winter', 3),
  ('done_series_triangle', 3),
  ('done_series_samurai', 3),
  ('done_series_western', 3),
  ('done_series_bakery', 3),
  ('done_series_fishing', 3),
  ('done_series_neon', 3),
  ('done_series_meteor', 3)
on conflict (id) do update set grade = excluded.grade;

-- 5. 업적 목록 + 새로 깬 업적 (24 본문 + 시리즈 완성)
create or replace function public.pingpong_achievements(p_token text) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare
  pl pingpong_players := pingpong__session_player(p_token);
  fresh text[];
begin
  if pl.id is null then return json_build_object('status', 'no_session'); end if;
  fresh := pingpong__ach_check(pl.id);
  -- 24: 세트 칭호 (지금 입은 세트 / 완전 세트)
  fresh := fresh || pingpong__ach_grant(pl.id, (select array_remove(array['set_' || s.set_id, case when s.full then 'setfull_' || s.set_id end], null)
                                                  from pingpong__set_of(pl.equip) s));
  fresh := fresh || pingpong__ach_grant(pl.id, pingpong__series_done(pl.id));   -- 207: 시리즈 완성 ★★★
  return pingpong__ach_json(pl.id, fresh);
end $$;
revoke all on function public.pingpong_achievements(text) from public;
grant execute on function public.pingpong_achievements(text) to anon, authenticated;

select 'ok 207' as done,
  (select count(*) from public.pingpong_items where id ~ '^(head|body|acc)_series_(samurai|western|fishing|neon|meteor)$') as items,
  (select count(*) from public.pingpong_ach where id ~ '^(set|setfull)_series_(samurai|western|fishing|neon|meteor)$' or id like 'done\_series\_%') as titles;
