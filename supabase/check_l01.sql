-- 🔒 문 잠김 점검 (HANDOVER L-01·L-02) — 읽기만 함, 아무것도 안 바꿈. 몇 번 실행해도 됨.
-- 번호 없는 파일 = 조회용 (check.cjs가 로컬 DB에서 0줄인지 확인함).
-- 쓰는 법: Supabase SQL Editor에 통째로 붙여 넣고 Run.
--   결과 0줄("No rows returned") = 정상. 줄이 나오면 그대로 복사해서 Claude에게.
-- 보는 것:
--   ① 함수_열림   브라우저(anon)가 부를 수 있으면 안 되는 pingpong 함수가 열려 있음
--                 (옛 정산 함수 pingpong_match_finish·finish_match·record_match·ach_match·ach_people·record_rally 포함)
--   ② 함수_없음   열려 있어야 할 함수가 없거나 닫혀 있음 (= 어떤 SQL이 실행 안 됨, 게임 기능 고장)
--   ③ 표_RLS꺼짐  pingpong 표에 RLS(잠금)가 꺼져 있음
--   ④ 표_열림     브라우저(anon/authenticated)가 표를 직접 읽거나 쓸 권한이 있음
--   ⑤ 정책        표에 RLS 정책이 있음 (이 게임은 정책 0개가 정상 — 함수로만 드나듦)
--   ⑥ 경로_없음   security definer 함수에 search_path 고정이 없음 (86에서 고친 것)
-- 새 SQL에서 브라우저용 함수를 추가하면 아래 목록에도 이름을 넣는다 (check.cjs가 알려 줌).

with expected(name) as (
  select unnest(array[
    'pingpong_achievements', 'pingpong_admin_ban', 'pingpong_admin_coin_log', 'pingpong_admin_coins', 'pingpong_admin_delete', 'pingpong_admin_disputes', 'pingpong_admin_goal_approve', 'pingpong_admin_item_sale', 'pingpong_admin_items', 'pingpong_admin_log', 'pingpong_admin_login', 
    'pingpong_admin_logout', 'pingpong_admin_notice', 'pingpong_admin_pin_reset', 'pingpong_admin_rename', 'pingpong_admin_player', 'pingpong_admin_players', 'pingpong_admin_report_done', 'pingpong_admin_reports', 'pingpong_admin_shop', 'pingpong_admin_stats', 'pingpong_admin_state', 'pingpong_admin_xmas_config', 'pingpong_admin_unban', 'pingpong_admin_wish_delete', 'pingpong_admin_wish_photo', 'pingpong_admin_wish_photo_delete', 'pingpong_admin_wish_edit', 'pingpong_admin_wish_hide', 'pingpong_admin_wishes', 'pingpong_admin_xmas_sale', 
    'pingpong_ai_ach', 'pingpong_ai_rally', 'pingpong_ai_start', 'pingpong_bf_clear', 'pingpong_bf_fame', 
    'pingpong_bf_fame_all', 'pingpong_bf_home', 'pingpong_bf_join', 'pingpong_bf_lost', 'pingpong_bf_photos', 'pingpong_bf_pose', 'pingpong_buy', 'pingpong_cat_feed', 
    'pingpong_cat_list', 'pingpong_cat_pet', 'pingpong_cat_wear', 'pingpong_change_pin', 'pingpong_chat_me', 
    'pingpong_npc_me', 'pingpong_npc_meet', 'pingpong_npc_take', 'pingpong_npc_claim', 'pingpong_npc_did', 'pingpong_npc_party',  -- 159·163·164 🧭 숨은 단골들
    'pingpong_museum_counts',  -- 167 🏛️ 역사관 숫자
    'pingpong_kimch', 'pingpong_kimch_rally',  -- 183·185 🍞 김제빵을 이겨라
    'pingpong_stealth',  -- 191 📦 쉿, 낚시 금지
    'pingpong_friends', 'pingpong_friend_ask', 'pingpong_friend_answer', 'pingpong_friend_drop', 'pingpong_friend_code', 'pingpong_commute_friend_rank',  -- 187 👥 친구
    'pingpong_carup_me', 'pingpong_carup_enhance', 'pingpong_carup_buy_ticket', 'pingpong_carup_top3', 'pingpong_carup_gift',  -- 155·173 🚗 자동차 강화
    'pingpong_admin_commute', 'pingpong_admin_commute_held', 'pingpong_admin_commute_drop', 'pingpong_admin_commute_strict',  -- 181
    'pingpong_commute_log', 'pingpong_admin_commute_use',  -- 184 🚗 09시 이용 기록
    'pingpong_commute_adopt', 'pingpong_commute_board', 'pingpong_commute_buy_car', 'pingpong_commute_rank', 
    'pingpong_commute_finish', 'pingpong_commute_gacha', 'pingpong_commute_ghost_get', 'pingpong_commute_ghost_save', 'pingpong_commute_guest_claim', 'pingpong_commute_guest_finish', 'pingpong_commute_guest_start', 'pingpong_commute_linked', 'pingpong_commute_me', 
    'pingpong_commute_move', 'pingpong_commute_pet', 'pingpong_commute_start', 'pingpong_commute_today', 
    'pingpong_commute_story_me', 'pingpong_commute_story_start', 'pingpong_commute_story_finish',  -- 152 ❄️ 마지막 퇴근길
    'pingpong_daily', 'pingpong_equip', 'pingpong_equip_emotes', 'pingpong_fish_bag', 'pingpong_fish_cast', 
    'pingpong_fish_dex', 'pingpong_fish_dex_import', 'pingpong_fish_finish', 'pingpong_fish_finish_c', 'pingpong_fish_finish_ws', 'pingpong_fish_news', 
    'pingpong_fish_rank', 'pingpong_fish_rank_all', 'pingpong_fish_sell', 'pingpong_fish_sell_one', 'pingpong_fish_swap', 'pingpong_fish_wholesale', 'pingpong_furn_buy', 'pingpong_furn_get', 'pingpong_gacha', 
    'pingpong_goal_claim', 'pingpong_goal_status', 'pingpong_guest_nick', 'pingpong_h2h', 'pingpong_home_buy', 'pingpong_home_car', 'pingpong_home_cats', 'pingpong_home_deco', 'pingpong_home_get', 'pingpong_home_save', 'pingpong_home_tank', 'pingpong_home_village', 'pingpong_home_win', 'pingpong_login', 
    'pingpong_logout', 'pingpong_logout_all', 'pingpong_match_ach', 'pingpong_match_join', 'pingpong_match_kim', 
    'pingpong_match_people', 'pingpong_match_result', 'pingpong_me', 'pingpong_mission_cheer', 'pingpong_mission_event',
    'pingpong_mission_match', 'pingpong_mission_sync', 'pingpong_missions', 'pingpong_my_ranks', 'pingpong_notice', 'pingpong_now', 'pingpong_outfit_set_icon', 'pingpong_outfit_set_save', 'pingpong_outfit_set_wear', 'pingpong_outfit_sets_get', 'pingpong_plaza_buy', 'pingpong_ranking', 
    'pingpong_recover', 'pingpong_recover_code', 'pingpong_recover_info', 'pingpong_report', 'pingpong_rm_skill', 'pingpong_seat', 
    'pingpong_set_title', 'pingpong_shop', 'pingpong_signup', 'pingpong_xmas_gift_open', 
    'pingpong_xmas_gift_status', 'pingpong_xmas_wish_like', 'pingpong_xmas_wish_report', 
    'pingpong_xmas_snow', 'pingpong_xmas_wish_save', 'pingpong_xmas_wishes_list', 'pingpong_xmas_wish_photo_add', 'pingpong_xmas_wish_photo',
    'pingpong_anniv', 'pingpong_anniv_event', 'pingpong_anniv_claim',  -- 128 🎂 한 달 도장판
    'pingpong_liar_start', 'pingpong_liar_join', 'pingpong_liar_deal', 'pingpong_liar_role', 'pingpong_liar_vote_open',  -- 132 🕵️ 라이어
    'pingpong_liar_vote', 'pingpong_liar_tally', 'pingpong_liar_guess', 'pingpong_liar_abort',
    'pingpong_tele_start', 'pingpong_tele_join', 'pingpong_tele_deal', 'pingpong_tele_vote_open',  -- 145 🎨 텔레스트레이션
    'pingpong_tele_vote', 'pingpong_tele_tally', 'pingpong_tele_abort',
    'pingpong_feedback', 'pingpong_admin_feedbacks', 'pingpong_admin_feedback_done',  -- 166 📮 건의·버그 제보
    'pingpong_res_me', 'pingpong_res_agree', 'pingpong_res_report', 'pingpong_res_begin', 'pingpong_res_end', 'pingpong_res_friend', 'pingpong_res_memo', 'pingpong_admin_res_memos', 'pingpong_admin_res', 'pingpong_admin_res_switch', 'pingpong_admin_res_done',  -- 200 💬 AI 주민 (begin·end는 서버 비밀이 있어야 함)
    'pingpong_study_me', 'pingpong_study_start', 'pingpong_study_check', 'pingpong_study_stop',  -- 175 📖 독서실 공부 시간
    'pingpong_study_room', 'pingpong_study_sit', 'pingpong_study_gift',  -- 176 📖 독서실 같이 앉기
    'pingpong_admin_player_extra', 'pingpong_admin_gacha_feed', 'pingpong_admin_world'  -- 174 🛠️ 관리자 모니터링 확장
  ])
),
fns as (
  select p.oid, p.proname, p.oid::regprocedure::text as sig, p.prosecdef, p.proconfig
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'public' and p.proname like 'pingpong%' and p.prokind = 'f'
),
rels as (
  select c.oid, c.relname, c.relkind, c.relrowsecurity
  from pg_class c join pg_namespace n on n.oid = c.relnamespace
  where n.nspname = 'public' and c.relname like 'pingpong%' and c.relkind in ('r', 'p', 'v', 'm')
)
select '① 함수_열림' as kind, f.sig as name, '브라우저가 부를 수 있음 → revoke 필요' as note
  from fns f
  where (has_function_privilege('anon', f.oid, 'execute') or has_function_privilege('authenticated', f.oid, 'execute'))
    and f.proname not in (select name from expected)
union all
select '② 함수_없음', e.name, '없거나 브라우저가 못 부름 → 그 함수를 만드는 SQL 확인'
  from expected e
  where not exists (select 1 from fns f where f.proname = e.name and has_function_privilege('anon', f.oid, 'execute'))
union all
select '③ 표_RLS꺼짐', r.relname, 'alter table ... enable row level security 필요'
  from rels r where r.relkind in ('r', 'p') and not r.relrowsecurity
union all
select '④ 표_열림', r.relname || ' (' || who || ': ' || priv || ')', 'revoke all ... from anon, authenticated 필요'
  from rels r
  cross join (values ('anon'), ('authenticated')) w(who)
  cross join (values ('select'), ('insert'), ('update'), ('delete'), ('truncate'), ('references'), ('trigger')) v(priv)
  where has_table_privilege(w.who, r.oid, v.priv)
union all
select '⑤ 정책', pol.tablename || ' / ' || pol.policyname, '정책이 있음 (의도한 것인지 확인)'
  from pg_policies pol where pol.schemaname = 'public' and pol.tablename like 'pingpong%'
union all
select '⑥ 경로_없음', f.sig, 'set search_path = public, extensions 필요'
  from fns f
  where f.prosecdef and not exists (select 1 from unnest(coalesce(f.proconfig, '{}')) c where c like 'search_path=%')
order by 1, 2;
