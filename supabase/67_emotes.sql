-- 준비하시고, 스매시! — 67: 😀 감정표현 아이템 25개 + 옷장 감정표현 4칸 (docs/dev/emotes.md 2단계)
-- Supabase 대시보드 → SQL Editor에 붙여 넣고 Run. 여러 번 실행해도 괜찮다. 언제든(06 뒤).
--
--  · 아이템 목록 = src/items.js EMOTE_LIST와 같게 (id = 'emote_' + 동작 키)
--  · 아직 뽑기·직접 구매에 안 넣음(on_sale = false) — 5단계에서 뽑기 통에 넣을 때 따로 켬.
--    다시 실행해도 on_sale은 건드리지 않음(켠 뒤에 다시 실행해도 꺼지지 않게)
--  · 장착: equip.emote = ["emote_v", null, "emote_siu", null] (4칸, 빈칸 null). 가진 감정표현만, 같은 것 두 번 X
--  · 보기만 다름 (판정·네트워크 메시지 그대로)

insert into public.pingpong_items(id, pool, cat, grade, on_sale) values
  ('emote_v',          'char', 'emote', 'common', false),
  ('emote_thumb',      'char', 'emote', 'common', false),
  ('emote_heart',      'char', 'emote', 'common', false),
  ('emote_bow',        'char', 'emote', 'common', false),
  ('emote_flex',       'char', 'emote', 'common', false),
  ('emote_paddleUp',   'char', 'emote', 'common', false),
  ('emote_hello',      'char', 'emote', 'common', false),
  ('emote_backThumb',  'char', 'emote', 'common', false),
  ('emote_gyaru',      'char', 'emote', 'common', false),
  ('emote_muscle',     'char', 'emote', 'rare',   false),
  ('emote_dance',      'char', 'emote', 'rare',   false),
  ('emote_clap',       'char', 'emote', 'rare',   false),
  ('emote_spinPaddle', 'char', 'emote', 'rare',   false),
  ('emote_shoulder',   'char', 'emote', 'rare',   false),
  ('emote_doze',       'char', 'emote', 'rare',   false),
  ('emote_twirl',      'char', 'emote', 'rare',   false),
  ('emote_slump',      'char', 'emote', 'rare',   false),
  ('emote_siu',        'char', 'emote', 'legend', false),
  ('emote_trophy',     'char', 'emote', 'legend', false),
  ('emote_stage',      'char', 'emote', 'legend', false),
  ('emote_charge',     'char', 'emote', 'legend', false),
  ('emote_mvp',        'char', 'emote', 'legend', false),
  ('emote_disco',      'char', 'emote', 'legend', false),
  ('emote_angler',     'char', 'emote', 'legend', false),
  ('emote_t1',         'char', 'emote', 'legend', false)
on conflict (id) do update set pool = excluded.pool, cat = excluded.cat, grade = excluded.grade;

-- 감정표현 4칸 한꺼번에 저장. p_items = 4칸(빈칸 null). 다 비우면 equip에서 emote를 지움
create or replace function public.pingpong_equip_emotes(p_token text, p_items text[]) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare
  pl pingpong_players := pingpong__session_player(p_token);
  arr jsonb := '[]'::jsonb;
  it text;
  i int;
begin
  if pl.id is null then return json_build_object('status', 'no_session'); end if;
  if p_items is null or coalesce(array_length(p_items, 1), 0) > 4 then return json_build_object('status', 'bad'); end if;
  for i in 1..4 loop
    it := p_items[i]; -- 모자라면 null
    if it is not null then
      if arr @> jsonb_build_array(it) then return json_build_object('status', 'bad'); end if; -- 같은 것 두 번
      if not exists (select 1 from pingpong_inventory v join pingpong_items t on t.id = v.item_id
                     where v.player_id = pl.id and v.item_id = it and t.cat = 'emote') then
        return json_build_object('status', 'not_owned');
      end if;
    end if;
    arr := arr || jsonb_build_array(it);
  end loop;
  if arr = '[null, null, null, null]'::jsonb then
    update pingpong_players set equip = equip - 'emote' where id = pl.id returning * into pl;
  else
    update pingpong_players set equip = equip || jsonb_build_object('emote', arr) where id = pl.id returning * into pl;
  end if;
  return pingpong__shop_json(pl);
end $$;

revoke all on function public.pingpong_equip_emotes(text, text[]) from public;
grant execute on function public.pingpong_equip_emotes(text, text[]) to anon, authenticated;

-- ───────── 운영자용 (5단계 전, 테스트할 때) ─────────
-- 감정표현 25개 모두 주기:
--   insert into public.pingpong_inventory(player_id, item_id)
--   select p.id, i.id from public.pingpong_players p, public.pingpong_items i
--   where p.nick_key = lower('닉네임') and i.cat = 'emote' on conflict do nothing;
