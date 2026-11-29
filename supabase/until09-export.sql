-- 🚗 '09시까지 출근하세요' 옛 서버 → 탁구 서버로 랭킹·명예의 전당 옮기기 ① (docs/dev/commute.md 6장 2-4)
-- ⚠️ 이 글은 '09시' Supabase(hfqolkpghockqytdjjfn)의 SQL Editor에서 실행한다. 탁구 서버가 아님!
-- 읽기만 함 (09시 서버는 하나도 안 바뀜). 여러 번 실행해도 괜찮다.
--
-- 실행하면 결과가 한 줄 나온다:
--   · '랭킹 줄 수'·'전당 줄 수' = 옮길 기록 수 (나중에 탁구 쪽 결과와 맞춰 보기)
--   · '이 칸을 통째로 복사' = 'select public.pingpong_commute_import(…' 로 시작해서 ');' 로 끝나는 긴 글
--     → 이 칸을 복사해서 '탁구' Supabase SQL Editor에 붙여 넣고 Run (탁구 쪽에 54번 SQL이 먼저 실행돼 있어야 함)
-- 줄 통째로(to_jsonb) 꺼내므로 칸 이름을 몰라도 된다. 기기 ID는 탁구 쪽에서 sha256으로 바꿔서만 저장한다.
-- ⚠️ 복사한 글에는 기기 ID가 들어 있으니 다른 곳(카톡·메모 등)에 붙여 넣지 말 것.

select
  (select count(*) from public.time_records) as "랭킹 줄 수",
  (select count(*) from public.hall_of_fame) as "전당 줄 수",
  'select public.pingpong_commute_import($smash$' || json_build_object(
    'top',  coalesce((select json_agg(to_jsonb(t)) from public.time_records t), '[]'::json),
    'fame', coalesce((select json_agg(to_jsonb(f)) from public.hall_of_fame f), '[]'::json)
  )::text || '$smash$::jsonb);' as "이 칸을 통째로 복사";
