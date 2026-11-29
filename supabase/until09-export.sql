-- 🚗 '09시까지 출근하세요' 옛 서버 → 탁구 서버로 랭킹·명예의 전당·크레딧 옮기기 ① (docs/dev/commute.md 6장 2-4·2-5)
-- ⚠️ 이 글은 '09시' Supabase(hfqolkpghockqytdjjfn)의 SQL Editor에서 실행한다. 탁구 서버가 아님!
-- 09시 서버의 표는 하나도 안 바뀜 (잠깐 쓰는 임시 함수 pg_temp.smash_snap 하나만 만들고, 창을 닫으면 사라짐). 여러 번 실행해도 괜찮다.
--
-- 실행하면 결과가 한 줄 나온다:
--   · '랭킹 줄 수'·'전당 줄 수'·'크레딧 기기 수' = 옮길 기록 수 (나중에 탁구 쪽 결과와 맞춰 보기)
--   · '이 칸을 통째로 복사' = 'select public.pingpong_commute_import(…' 로 시작해서 ');' 로 끝나는 긴 글
--     → 이 칸을 복사해서 '탁구' Supabase SQL Editor에 붙여 넣고 Run (탁구 쪽에 54·56번 SQL이 먼저 실행돼 있어야 함)
-- 랭킹·전당은 줄 통째로(to_jsonb) 꺼내므로 칸 이름을 몰라도 된다. 기기 ID는 탁구 쪽에서 sha256으로 바꿔서만 저장한다.
-- 크레딧(2-5 반값 환전용): snap_player 함수가 저장하는 표를 스스로 찾아서, 기기마다 가장 최근 요약의 크레딧(cr)만 꺼낸다.
--   옛 사이트는 계속 요약을 보내므로, 옛 사이트를 닫기 직전에 한 번 더 실행해서 탁구 쪽에 다시 넣으면 그때까지 번 크레딧이 들어간다.
-- ⚠️ 복사한 글에는 기기 ID가 들어 있으니 다른 곳(카톡·메모 등)에 붙여 넣지 말 것.

create or replace function pg_temp.smash_snap() returns json
language plpgsql as $f$
declare src text; t text; r json;
begin
  select prosrc into src from pg_proc where proname = 'snap_player' limit 1;
  if src is null then return json_build_object('table', null, 'rows', '[]'::json); end if;
  for t in select (regexp_matches(src, '(?:insert\s+into|update)\s+(?:public\.)?"?(\w+)"?', 'gi'))[1] loop
    if exists (select 1 from information_schema.columns c where c.table_schema = 'public' and c.table_name = t and c.column_name ilike '%device%') then
      execute format($q$
        select coalesce(json_agg(json_build_object('d', d, 'cr', cr, 'at', at)), '[]'::json) from (
          select distinct on (d) d, cr, at from (
            select (select value from jsonb_each_text(j) where key ilike '%%device%%' limit 1) as d,
                   coalesce(j->>'cr', j->>'credits',
                            (select v->>'cr' from jsonb_each(j) e(k, v) where jsonb_typeof(v) = 'object' and v ? 'cr' limit 1)) as cr,
                   coalesce(j->>'snap_at', j->>'updated_at', j->>'at', j->>'created_at') as at
            from (select to_jsonb(x) as j from public.%I x) s) s2
          where d is not null and cr is not null
          order by d, at desc nulls last) s3 $q$, t) into r;
      return json_build_object('table', t, 'rows', r);
    end if;
  end loop;
  return json_build_object('table', null, 'rows', '[]'::json);
end $f$;

with snap as (select pg_temp.smash_snap() as s)
select
  (select count(*) from public.time_records) as "랭킹 줄 수",
  (select count(*) from public.hall_of_fame) as "전당 줄 수",
  (select json_array_length(s->'rows') from snap) as "크레딧 기기 수",
  (select s->>'table' from snap) as "크레딧 표",
  'select public.pingpong_commute_import($smash$' || json_build_object(
    'top',  coalesce((select json_agg(to_jsonb(t)) from public.time_records t), '[]'::json),
    'fame', coalesce((select json_agg(to_jsonb(f)) from public.hall_of_fame f), '[]'::json)
  )::text || '$smash$::jsonb);'
  || E'\nselect public.pingpong_commute_import_credits($smash$' || json_build_object('snap', (select s->'rows' from snap))::text || '$smash$::jsonb);'
  as "이 칸을 통째로 복사";
