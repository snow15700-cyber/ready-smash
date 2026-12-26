// 🎣 낚시 아이템 18개 목록 (docs/dev/fishing/items.md 3·4장) — 이름·등급·설명·해금 조건은 여기 한곳. 3D 모양은 rods.js·bobs.js, 작은 그림은 src/thumbs/gear/<id>.webp(npm run thumbs -- --gear)
// 해금 = 살 수 있게 되는 것(공짜로 주지 않음, 사용자 확정 12/26). fish = 낚은 물고기 누적 마릿수 · combo = 물고기 한 마리의 줄다리기에서 Perfect 연속 · ach = 업적 하나
// need = 그 업적보다 더 많이 해야 하는 조건 글자 (있으면 업적을 깼다고 해금은 아님 — 서버가 따로 셈)
const G = (id, name, grade, desc, unlock) => ({ id, slot: id.slice(0, 3), name, grade, desc, unlock });
export const GEAR = [
  G('rod_scallion', '대파', 'rare', '당기면 초록 잎이 휘청휘청 흔들려요.', { fish: 100 }),
  G('rod_selfie', '셀카봉', 'rare', '물고기를 잡는 순간 휴대폰이 번쩍, 찰칵!', { ach: 'meet5' }),
  G('rod_broom', '마당 빗자루', 'rare', '당기면 솔이 부스스 벌어져요.', { ach: 'junk_all' }),
  G('rod_skewer', '탁구채 꼬치', 'rare', '박자를 맞추면 탁구채가 아래부터 하나씩 빙글 돌아요.', { ach: 'perf500' }),
  G('rod_bamboo', '대나무', 'rare', '박자를 맞추면 잎이 팔랑팔랑 떨어져요.', { ach: 'fish10' }),
  G('rod_guitar', '일렉기타', 'legend', '박자를 맞추면 줄이 빛나고 음표가 튀어나와요.', { combo: 15 }),
  G('rod_eq', '이퀄라이저', 'legend', '불빛 8칸이 박자마다 솟고, 연속으로 맞출수록 높이 머물러요.', { ach: 'cm_neon_lap' }),
  G('rod_galaxy', '은하수', 'legend', '대 속에 별이 흐르고, 박자를 맞추면 별똥별이 끝까지 달려가요.', { fish: 800 }),
  G('rod_coral', '용왕의 산호', 'legend', '물방울이 떠다니고, 박자를 맞추면 소용돌이쳐 올라가요.', { ach: 'fish_all' }),
  G('rod_whale', '핑퐁 고래', 'myth', '작은 고래가 낚싯대를 돌며 헤엄치고, 잡는 순간 큰 고래가 물고기를 받쳐 올려요.', { ach: 'bf_home3', home3: 5, need: '대어잡이 3막 물고기를 들고 귀항 5번' }),
  G('bob_carrot', '당근', 'rare', '물에 꽂힌 당근. 초록 잎 끝이 빛나요.', { fish: 30 }),
  G('bob_duck', '고무 오리', 'rare', '막대 위에 앉은 오리. 입질이 오면 같이 쏙 잠겨요.', { ach: 'duck10' }),
  G('bob_shrimp', '새우튀김', 'rare', '꼬리를 위로 하고 비스듬히 떠 있어요.', { fish: 200 }),
  G('bob_pong', '탁구공', 'rare', '막대 위에 올라앉은 주황 탁구공이에요.', { ach: 'games50' }),
  G('bob_lolli', '막대사탕', 'rare', '소용돌이무늬 막대사탕이에요.', { ach: 'days5' }),
  G('bob_octo', '아기 문어', 'legend', "막대를 껴안고 자다가, 날아갈 때와 진짜 입질('!') 뒤에만 눈을 번쩍 떠요.", { ach: 'fish_legend' }),
  G('bob_light', '작은 등대', 'legend', '등불이 물에 비치고, 박자를 맞추면 환해져요.', { fish: 500 }),
  G('bob_mirror', '미러볼', 'legend', '물 위에 색 점이 퍼지고, 박자를 맞추면 빨리 돌아요.', { ach: 'bf_mates10' }),
];
export const GEAR_SLOT = { rod: '낚싯대', bob: '찌' };
export const gearOfAch = (achId) => GEAR.filter((g) => g.unlock.ach === achId);
// ── 해금 진행 (서버 supabase/165 pingpong__gear_prog와 같은 규칙). prog = { fish, combo, home3, ach: [깬 업적 id] } | null(아직 모름)
// → { open, have, need, kind } (업적은 have 0|1 · need 1)
export const GEAR_BY = Object.fromEntries(GEAR.map((g) => [g.id, g]));
export function gearState(g, prog) {
  const u = g.unlock, kind = u.home3 ? 'home3' : u.fish ? 'fish' : u.combo ? 'combo' : 'ach', need = u[kind] && kind !== 'ach' ? u[kind] : 1;
  const have = !prog ? 0 : kind === 'ach' ? +(prog.ach || []).includes(u.ach) : prog[kind] || 0;
  return { kind, need, have: Math.min(have, need), open: have >= need };
}
