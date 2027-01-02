import * as THREE from 'three';
import { PADDLE_MODELS, makePaddle as makePaddleModel } from './paddles.js';
import { OUTFITS, makeOutfit } from './outfits.js';
import { BALLS, makeBall } from './balls.js';
import { TABLES, makeTable } from './tables.js';
import { HATS, makeHat } from './hats.js';
import { FACE_LIST, makeFace } from './faces.js';
import { ACCS, makeAcc } from './accs.js';
import './games/stealth/hat.js'; // 📦 활어 상자 모자 (addHat)
import { isShared } from './util.js';
import './games/npc/fine/index.js'; // 🧭 숨은 단골 옷·머리 (addOutfit·addHat)
import { NPCS, OPEN } from './games/npc/data.js';
import { HAND_R } from './hands.js';
import { SEASON_XMAS } from './xmas/flag.js';
import { smashImage, smashArtImage } from './smashLook.js';
import './games/kimch/darkLook.js'; // 🌑 밤·흑막 김제빵 차림 모양 (addHat·addAcc·addOutfit)
import { DARK_ITEMS } from './games/kimch/darkItems.js';
import { GEAR } from './games/fishing/gear.js'; // 🎣 낚싯대·찌 (이름·등급·해금)
import { mythicEmoteSwatchHtml } from './mythicEmotes/index.js';
import { SERIES_ITEMS } from './series/index.js'; // ❄️·△ 스매시·감정표현 시리즈 꾸미기 (addOutfit·addHat·addAcc)
export { smashImage, smashArtImage };

// 상점 아이템 목록 (기획서 4장). 이름·모양은 여기, 뽑기·구매 규칙은 서버(supabase/06_shop.sql)가 정한다.
// ⚠️ 아이템을 추가·변경하면 06_shop.sql의 pingpong_items 목록(insert)도 똑같이 고쳐야 한다.
//
// pool: 'char' 캐릭터 뽑기(머리·얼굴·악세사리·몸·감정표현) | 'arena' 🏓 탁구 뽑기(배경·탁구채·탁구공·탁구대·스매시 연출 — 예전 '탁구 뽑기', 키는 그대로, SQL 101) | 'xmas' 크리스마스 한정
// grade: 'common' 일반 | 'rare' 고급 | 'legend' 전설 | 'myth' 신화(12/15, 전설 위, 자기 통에서만 2% — 스매시 연출·탁구채 = 탁구, 감정표현·몸·머리·악세사리 = 캐릭터, SQL 204).  기본 아이템(default)은 처음부터 가지고 있고 팔지 않는다.

export const POOLS = {
  char: { name: '캐릭터 뽑기', icon: '🎽', desc: '머리 · 얼굴 · 악세사리 · 몸 · 감정표현(승리 포즈)', pity: 40 },
  arena: { name: '탁구 뽑기', icon: '🏓', desc: '배경 · 탁구채 · 탁구공 · 탁구대 · 스매시 연출', pity: 40 }, // 🗂️ shop.md 8장 ③
  xmas: { name: '크리스마스 뽑기', icon: '🎄', desc: '캐릭터(머리 · 얼굴 · 악세사리 · 몸 · 감정표현) · 탁구(배경 · 탁구채 · 탁구공 · 탁구대) 한정', pity: 25 },
};
export const GRADES = {
  common: { name: '일반', rate: 0.68, buy: 500, pieces: 50, dup: 2 }, // 12/15 신화 2%를 일반에서 뺌 (70 → 68)
  rare: { name: '고급', rate: 0.25, buy: 1500, pieces: 150, dup: 6 },
  legend: { name: '전설', rate: 0.05, buy: 5000, pieces: 500, dup: 30 },
  myth: { name: '신화', rate: 0.02, buy: 10000, pieces: 1000, dup: 60 }, // 🔴 12/15 사용자 확정 — 천장은 '전설 이상' 그대로
};
export const MYTH_OWNED = 0.005; // 신화를 하나라도 가진 사람의 신화 확률 (서버 131·165, 낚시 신화는 안 셈)
export const GRADE_ORDER = ['common', 'rare', 'legend', 'myth'];
export const isHigh = (g) => g === 'legend' || g === 'myth'; // 전설 이상 (뽑기 금빛·천장·업적)
// 🔴 신화 뽑기 통 분리 (SQL 204): char = 신화 몸·신화 감정표현 / arena = 신화 스매시 (+ 추후 신화 탁구채)
export const gachaMyth = (it, pool = null) => it?.grade === 'myth' && it.pool !== 'fish' && it.pool !== 'earn' && (!pool || it.pool === pool); // 뽑기에서 나오는 신화 (낚시·획득 전용 제외)
export const inPool = (it, pool) => it.pool === pool; // 통별 분리: 신화도 자기 통에서만 나옴 (SQL 204)
export const GACHA_PRICE = { 1: 100, 10: 900 };
export const PITY = 40; // 기본 천장 (통별 천장은 poolPity 사용: xmas = 25)
export const poolPity = (pool) => POOLS[pool]?.pity || PITY;
// 뽑기 통은 '일반' 아이템이 들어 있어야 열린다 (고급만 있으면 늘 고급이 나와서, 사용자 확정 2026-11-17).
// 서버도 같은 규칙(supabase/16_gacha_open.sql). 아이템 목록은 닫혀 있어도 보여 준다
export const poolOpen = (pool) => ITEMS.some((i) => i.pool === pool && i.grade === 'common' && forSale(i));
// 🏷️ 관리자가 하나씩 판매 중지한 아이템 (서버 상점 정보 'off', supabase/98 — xmas 통은 빼고 옴). 상점을 불러올 때마다 바뀜
export const SALE_OFF = new Set();
export const setSaleOff = (ids) => { SALE_OFF.clear(); for (const id of Array.isArray(ids) ? ids : []) SALE_OFF.add(id); };
// 뽑기·직접 구매에 들어 있는 것 (sale: false = 아직 안 팖, 서버 on_sale과 같게 · 관리자 판매 중지 SALE_OFF도 빠짐)
export const forSale = (it) => it.grade !== 'default' && it.sale !== false && !SALE_OFF.has(it.id);

// 카테고리. 순서대로 옷장 탭에 나온다. ready=false는 아직 아이템이 없음(곧 열림)
export const CATS = {
  paddle: { name: '탁구채', pool: 'arena', ready: true }, // 🏓 탁구 뽑기 (12/12, SQL 101)
  head: { name: '머리', pool: 'char', ready: true },
  face: { name: '얼굴', pool: 'char', ready: true },
  acc: { name: '악세사리', pool: 'char', ready: true },
  body: { name: '몸', pool: 'char', ready: true },
  smash: { name: '스매시 연출', pool: 'arena', ready: true }, // 💥 smash.md 3단계 (예전 '궤적' 자리)
  table: { name: '탁구대', pool: 'arena', ready: true },
  bg: { name: '배경', pool: 'arena', ready: true },
  ball: { name: '탁구공', pool: 'arena', ready: true },
  rod: { name: '낚싯대', pool: 'fish', ready: true }, // 🎣 뽑기 X — 해금한 뒤 코인·조각으로 삼 (fishing/items.md 5장, SQL 165)
  bob: { name: '찌', pool: 'fish', ready: true },
  emote: { name: '감정표현', pool: 'char', ready: true }, // 😀 하나가 아니라 4칸을 고름 (equip.emote = [id|null ×4], emotes.md 2단계)
};

// 😀 감정표현 (docs/dev/emotes.md). key = src/emotes.js EMOTES의 키(동작 표), no = 엑셀 번호. 이름·등급은 여기 한 곳(emotes.js가 가져다 씀)
// 캐릭터 뽑기 통에 같이 들어감(5단계, SQL 68 on_sale = true). 직접 구매·조각도 다른 아이템과 같음
export const EMOTE_SLOTS = 4; // 옷장에서 고르는 칸 수 (사용자 확정 12/3)
export const EMOTE_LIST = [
  ['v', 1, '브이', '✌️', 'common'], ['thumb', 2, '엄지 척', '👍', 'common'], ['heart', 3, '머리 위 손 하트', '🫶', 'common'],
  ['bow', 4, '꾸벅 인사', '🙇', 'common'], ['flex', 5, '1번 자세', '💪', 'common'], ['paddleUp', 6, '탁구채 번쩍', '🏓', 'common'],
  ['hello', 7, '안녕', '👋', 'common'], ['backThumb', 8, '자신만만', '😎', 'common'], ['gyaru', 24, '갸루피스', '✌️', 'common'],
  ['muscle', 9, '헬스 포징 3연속', '🏋️', 'rare'], ['dance', 10, '좌우 춤', '💃', 'rare'], ['clap', 11, '박수 + 깡총', '👏', 'rare'],
  ['spinPaddle', 12, '탁구채 돌리기', '🌀', 'rare'], ['shoulder', 13, '어깨춤', '🎶', 'rare'], ['doze', 14, '꾸벅꾸벅 졸기', '💤', 'rare'],
  ['twirl', 15, '한 바퀴 돌고 손 쫙', '🙌', 'rare'], ['slump', 16, '땅 치며 아쉬워하기', '😫', 'rare'],
  ['siu', 17, 'SIUUUUUU', '⚽', 'legend'], ['trophy', 18, '트로피 번쩍', '🏆', 'legend'], ['stage', 19, '폭죽 무대', '🎆', 'legend'],
  ['charge', 20, '기 모으기', '⚡', 'legend'], ['mvp', 21, 'MVP 단상', '🥇', 'legend'], ['disco', 22, '디스코 킹', '🕺', 'legend'],
  ['angler', 23, '강태공', '🎣', 'legend'], ['t1', 25, '티~원', '🤫', 'legend'],
  // 🎄 크리스마스 한정 3종
  ['xmas_gift', 26, '선물 내밀기', '🎁', 'common', 'xmas'],
  ['xmas_snowman', 27, '눈사람 만들기', '⛄', 'rare', 'xmas'],
  ['xmas_santa', 28, '산타 선물 뿌리기', '🎅', 'legend', 'xmas'],
  // 🔴 신화 감정표현 8종 (공식 신화 스매시 8종의 승리 에필로그 컷신, 캐릭터 뽑기 2% / 보유 시 0.5%, 10,000코인 / 1,000조각)
  ['myth_winter', 29, '빙결의 왕좌', '❄️', 'myth'],
  ['myth_samurai', 30, '천뢰일섬 : 납도', '⚔️', 'myth'],
  ['myth_western', 31, '하이눈 보안관', '🤠', 'myth'],
  ['myth_bakery', 32, '완벽한 반숙', '🍳', 'myth'],
  ['myth_fishing', 33, '고양이 떼 앙코르!', '🎣', 'myth'],
  ['myth_neon', 34, '네온 피날레', '🌃', 'myth'],
  ['myth_meteor', 35, '별의 심판 : 낙하 후', '☄️', 'myth'],
  ['myth_triangle', 36, '삼위일체 : 봉인', '△', 'myth'],
].map(([key, no, name, emo, grade, pool]) => ({ key, no, name, emo, grade, ...(pool ? { pool } : {}) }));

// 기본 아이템 (카테고리마다 하나, 장착 안 했을 때 이것)
export const DEFAULTS = { paddle: 'paddle_red', head: 'head_none', face: 'face_none', acc: 'acc_none', body: 'body_none', bg: 'bg_gym', ball: 'ball_white', table: 'table_blue', smash: 'smash_basic', rod: 'rod_basic', bob: 'bob_basic' };

// model: 모양이 다른 탁구채(paddles.js의 PADDLE_MODELS). 없으면 기본 탁구채에 color만 바꾼다
const paddle = (id, name, grade, color, extra = {}) => ({ id, cat: 'paddle', name, grade, color, ...extra });
// sound: 칠 때 나는 소리 종류 (audio.js의 HIT_SKINS). 없으면 기본 타구음
const gag = (id, name, grade, model, sound) => ({ id, cat: 'paddle', name, grade, model, ...(sound ? { sound } : {}) });
// 🐋 대어잡이 막 클리어 보상 (사장님 A·B·C 모습, achievements.js bf_act1~3 · supabase/70_bigfish_ach.sql)
export const BOSS_SETS = [
  { ach: 'bf_act1', outfit: 'boss_uncle', hat: 'boss_bandana', body: '횟집 런닝 앞치마', head: '물결 두건' },
  { ach: 'bf_act2', outfit: 'boss_market', hat: 'boss_towel', body: '수산시장 고무 앞치마', head: '수건 머리띠' },
  { ach: 'bf_act3', outfit: 'boss_sushi', hat: 'boss_hachi', body: '스시 장인 조리복', head: '꽈배기 머리띠' },
];
// 🧭 숨은 단골 보상 (npc.md 6장, supabase/159): 세 번째 부탁 = 머리 · 마지막 부탁 = 옷. 뽑기·구매 X. 게임에 나온 사람 것만
const NPC_SETS = NPCS.filter((n) => OPEN.includes(n.id));
export const ITEMS = [
  paddle('paddle_red', '빨강 탁구채', 'default', '#e0333c'),
  paddle('paddle_blue', '파랑 탁구채', 'common', '#2f6fe0'),
  paddle('paddle_green', '초록 탁구채', 'common', '#2fa65a'),
  paddle('paddle_yellow', '노랑 탁구채', 'common', '#f2c230'),
  paddle('paddle_black', '검정 탁구채', 'common', '#2b2a33'),
  paddle('paddle_pink', '분홍 탁구채', 'common', '#ff7fb0'),
  paddle('paddle_gold', '황금 탁구채', 'rare', '#e8b923', { emissive: '#7a5200', glow: 0.6 }),
  paddle('paddle_neon', '네온 탁구채', 'rare', '#3dffa0', { emissive: '#19ff8c', glow: 0.9 }),
  // 무늬 (일반)
  gag('paddle_stripe', '줄무늬 탁구채', 'common', 'stripe'),
  gag('paddle_dots', '물방울 탁구채', 'common', 'dots'),
  gag('paddle_hearts', '하트 탁구채', 'common', 'hearts'),
  gag('paddle_bolt', '번개 탁구채', 'common', 'bolt'),
  // 개그 탁구채 (고급)
  gag('paddle_toast', '식빵', 'rare', 'toast', 'bread'),
  gag('paddle_baguette', '바게트', 'rare', 'baguette', 'bread'),
  gag('paddle_donut', '도넛', 'rare', 'donut', 'bread'),
  gag('paddle_pizza', '피자 한 조각', 'rare', 'pizza', 'bread'),
  gag('paddle_melon', '수박 조각', 'rare', 'melon', 'melon'),
  gag('paddle_waffle', '와플', 'rare', 'waffle', 'bread'),
  gag('paddle_mackerel', '고등어', 'rare', 'mackerel', 'fish'),
  gag('paddle_scoop', '밥주걱', 'rare', 'scoop', 'plastic'),
  gag('paddle_slipper', '삼선 슬리퍼', 'rare', 'slipper', 'plastic'),
  gag('paddle_swatter', '파리채', 'rare', 'swatter', 'plastic'),
  gag('paddle_fan', '태극 부채', 'rare', 'fan', 'plastic'),
  gag('paddle_sponge', '수세미', 'rare', 'sponge', 'sponge'),
  gag('paddle_book', '탁구 교재', 'rare', 'book'),
  gag('paddle_eraser', '칠판지우개', 'rare', 'eraser', 'sponge'),
  gag('paddle_board', '도마', 'rare', 'board'),
  // 전설 7종: 모양을 정성껏 + 전용 타구음
  gag('paddle_pan', '프라이팬', 'legend', 'pan', 'pan'),
  gag('paddle_guitar', '통기타', 'legend', 'guitar', 'guitar'),
  gag('paddle_keyboard', '키보드', 'legend', 'keyboard', 'keyboard'),
  gag('paddle_mouse', '마우스', 'legend', 'mouse', 'mouse'),
  gag('paddle_phone', '스마트폰', 'legend', 'phone', 'phone'),
  gag('paddle_duck', '고무 오리', 'legend', 'duck', 'duck'),
  gag('paddle_hammer', '뿅망치', 'legend', 'hammer', 'hammer'),
  // 🔴 신화 4종 (paddle-myth.md): 전용 동작·소리·랠리 10·20회에 깨어남
  gag('paddle_katana', '적뢰도', 'myth', 'katana', 'katana'),
  gag('paddle_revolver', '선다운 .45', 'myth', 'revolver', 'revolver'),
  gag('paddle_gauntlet', '황금 건틀렛', 'myth', 'gauntlet', 'gauntlet'),
  gag('paddle_keytar', '미드나이트 132', 'myth', 'keytar', 'keytar'),
  // 🎄 크리스마스 한정 탁구채 5종
  { ...gag('paddle_xmas_check', '빨강·초록 체크', 'common', 'xmas_check'), pool: 'xmas', sale: SEASON_XMAS },
  { ...gag('paddle_xmas_flake', '눈꽃 무늬', 'common', 'xmas_flake'), pool: 'xmas', sale: SEASON_XMAS },
  { ...gag('paddle_xmas_ginger', '진저브레드 쿠키', 'rare', 'xmas_ginger', 'bread'), pool: 'xmas', sale: SEASON_XMAS },
  { ...gag('paddle_xmas_cane', '지팡이 사탕', 'legend', 'xmas_cane', 'jingle'), pool: 'xmas', sale: SEASON_XMAS },
  { ...gag('paddle_xmas_gift', '선물 상자', 'legend', 'xmas_gift', 'gift'), pool: 'xmas', sale: SEASON_XMAS },
  // 몸 (한 벌씩 통째로, 모양은 outfits.js). 기본 = 흰 몸
  { id: 'body_none', cat: 'body', name: '기본 (흰 몸)', grade: 'default' },
  ...OUTFITS.map((o) => ({ id: 'body_' + o.id, cat: 'body', name: o.name, grade: o.grade, outfit: o.id, ...(o.pool ? { pool: o.pool } : {}), ...(o.pool === 'xmas' ? { sale: SEASON_XMAS } : {}) })),
  // 🐋 대어잡이 사장님 옷 (bigfish.md 2d): 뽑기·구매 X(sale: false) — 막 클리어 업적(ach)을 깨면 몸 + 머리를 같이 받음 (사용자 12/5)
  ...BOSS_SETS.map((b) => ({ id: 'body_' + b.outfit, cat: 'body', name: b.body, grade: 'rare', outfit: b.outfit, sale: false, ach: b.ach })),
  ...NPC_SETS.map((n) => ({ id: 'body_npc_' + n.id, cat: 'body', name: n.items.body, grade: n.grade, outfit: n.look.outfit, sale: false, npc: n.id })),
  // 머리 (모양은 hats.js) · 얼굴 (그림은 faces.js, 얼굴에 직접 그리는 것만). 기본 = 없음
  { id: 'head_none', cat: 'head', name: '없음', grade: 'default' },
  ...HATS.map((h) => ({ id: 'head_' + h.id, cat: 'head', name: h.name, grade: h.grade, hat: h.id, ...(h.pool ? { pool: h.pool } : {}), ...(h.pool === 'xmas' ? { sale: SEASON_XMAS } : {}) })),
  ...BOSS_SETS.map((b) => ({ id: 'head_' + b.hat, cat: 'head', name: b.head, grade: 'rare', hat: b.hat, sale: false, ach: b.ach })),
  { id: 'head_stealth_box', cat: 'head', name: '활어 상자 모자', grade: 'rare', hat: 'stealth_box', sale: false, ach: 'stealth10' }, // 📦 쉿, 낚시 금지 10편 (supabase/191)
  ...NPC_SETS.map((n) => ({ id: 'head_npc_' + n.id, cat: 'head', name: n.items.head, grade: n.grade, hat: n.look.hat, sale: false, npc: n.id })),
  { id: 'face_none', cat: 'face', name: '없음', grade: 'default' },
  ...FACE_LIST.map((f) => ({ id: 'face_' + f.id, cat: 'face', name: f.name, grade: f.grade, face: f.id, ...(f.pool ? { pool: f.pool } : {}), ...(f.pool === 'xmas' ? { sale: SEASON_XMAS } : {}) })),
  // 악세사리 (모양은 accs.js, 모자·얼굴과 동시 착용). 기본 = 없음
  { id: 'acc_none', cat: 'acc', name: '없음', grade: 'default' },
  ...ACCS.map((a) => ({ id: a.item || 'acc_' + a.id, cat: 'acc', name: a.name, grade: a.grade, acc: a.id, ...(a.pool ? { pool: a.pool } : {}), ...(a.pool === 'xmas' ? { sale: SEASON_XMAS } : {}) })),
  // 배경 (탁구 뽑기). arena = scene.js의 setArena / arenas.js의 ARENAS 이름. 방에서는 방장 것이 모두에게 보인다
  { id: 'bg_gym', cat: 'bg', name: '체육관·강당', grade: 'default', arena: 'gym' },
  { id: 'bg_classroom', cat: 'bg', name: '교실', grade: 'common', arena: 'classroom' },
  { id: 'bg_training', cat: 'bg', name: '교육장', grade: 'common', arena: 'training' },
  { id: 'bg_parking', cat: 'bg', name: '지하 주차장', grade: 'common', arena: 'parking' },
  { id: 'bg_commute', cat: 'bg', name: '출근길', grade: 'rare', arena: 'commute' },
  { id: 'bg_evening', cat: 'bg', name: '퇴근길', grade: 'rare', arena: 'evening' },
  { id: 'bg_picnic', cat: 'bg', name: '소풍길', grade: 'rare', arena: 'picnic' },
  { id: 'bg_beach', cat: 'bg', name: '해변', grade: 'rare', arena: 'beach' },
  { id: 'bg_bakery', cat: 'bg', name: '빵집', grade: 'rare', arena: 'bakery' },
  { id: 'bg_snow', cat: 'bg', name: '눈 오는 밤', grade: 'legend', arena: 'snow', pool: 'xmas', sale: SEASON_XMAS },
  // 탁구공 (탁구 뽑기). ball = balls.js의 BALLS id, sound = 바운드음(audio.js의 BOUNCE_SKINS). 방에서는 방장 것이 모두에게 보인다
  { id: 'ball_white', cat: 'ball', name: '흰색', grade: 'default', ball: 'white' },
  ...BALLS.map((b) => ({ id: 'ball_' + b.id, cat: 'ball', name: b.name, grade: b.grade, ball: b.id, ...(b.sound ? { sound: b.sound } : {}), ...(b.hatch ? { hatch: b.hatch } : {}), ...(b.pool ? { pool: b.pool } : {}), ...(b.pool === 'xmas' ? { sale: SEASON_XMAS } : {}) })),
  // 탁구대 (탁구 뽑기). table = tables.js의 TABLES id. 방에서는 방장 것이 모두에게 보인다. 공 튀는 소리는 안 바뀜(공이 정함)
  ...TABLES.map((t) => ({ id: 'table_' + t.id, cat: 'table', name: t.grade === 'default' ? '파랑' : t.name, grade: t.grade, table: t.id, ...(t.pool ? { pool: t.pool } : {}), ...(t.pool === 'xmas' ? { sale: SEASON_XMAS } : {}) })),
  // 감정표현 (캐릭터 뽑기 · 크리스마스 한정). emote = src/emotes.js EMOTES 키
  // 💥 스매시 연출 (smash.md 3단계, 사용자 확정 12/12: 기본 = 모두 가진 하양·금빛, 고급 3종). fx = smashLook.js SMASH_LOOKS 키 · match.js SMASH_PAUSE 키
  { id: 'smash_basic', cat: 'smash', name: '기본 스매시', grade: 'default', fx: 'basic' },
  { id: 'smash_fire', cat: 'smash', name: '불꽃 스매시', grade: 'rare', fx: 'fire' },
  { id: 'smash_bolt', cat: 'smash', name: '번개 스매시', grade: 'rare', fx: 'bolt' },
  { id: 'smash_comic', cat: 'smash', name: '만화 스매시', grade: 'rare', fx: 'comic' },
  // 🔴 신화 8종 (smash-legend.md, 12/15 사용자 이름·등급 확정, 탁구 뽑기에서만 2%). 매치 포인트(4점+)·랠리 30회+면 컷신, 평소엔 짧은 버전 (match.js smashCut)
  { id: 'smash_winter', cat: 'smash', name: '이터널 블리자드', grade: 'myth', fx: 'winter' },
  { id: 'smash_samurai', cat: 'smash', name: '천뢰일섬(天雷一閃)', grade: 'myth', fx: 'samurai' },
  { id: 'smash_western', cat: 'smash', name: '하이눈 매그넘', grade: 'myth', fx: 'western' },
  { id: 'smash_bakery', cat: 'smash', name: '반숙 후라이 스매시', grade: 'myth', fx: 'bakery' },
  { id: 'smash_fishing', cat: 'smash', name: '고양이 토스 !', grade: 'myth', fx: 'fishing' },
  { id: 'smash_neon', cat: 'smash', name: '네온 러시', grade: 'myth', fx: 'neon' },
  { id: 'smash_meteor', cat: 'smash', name: '별의 심판', grade: 'myth', fx: 'meteor' },
  { id: 'smash_triangle', cat: 'smash', name: '결계 : 삼위일체', grade: 'myth', fx: 'triangle' },
  // 🎣 낚시 아이템 (모양 = games/fishing/rods.js·bobs.js, 목록 그림 = thumbs/gear)
  { id: 'rod_basic', cat: 'rod', name: '기본 낚싯대', grade: 'default' },
  { id: 'bob_basic', cat: 'bob', name: '기본 찌', grade: 'default' },
  // 🌑 밤·흑막 김제빵 차림: 챌린지 단계(kimch)를 깬 사람만 코인으로 삼 (supabase/198)
  ...DARK_ITEMS.map((d) => ({ ...d, [{ paddle: 'model', head: 'hat', body: 'outfit', acc: 'acc' }[d.cat]]: d.id, ...(d.cat === 'paddle' ? { sound: 'pan' } : {}) })),
  ...GEAR.map((g) => ({ id: g.id, cat: g.slot, name: g.name, grade: g.grade, gear: g })),
  ...EMOTE_LIST.map((e) => ({ id: 'emote_' + e.key, cat: 'emote', name: e.name, grade: e.grade, emote: e.key, no: e.no, emo: e.emo, ...(e.pool ? { pool: e.pool } : {}), ...(e.pool === 'xmas' ? { sale: SEASON_XMAS } : {}) })),
  // ❄️·△ 스매시·감정표현 시리즈 꾸미기 (1차 6종, SQL 204)
  ...SERIES_ITEMS,
];
// 🎖️ 획득 전용(pool 'earn') = 뽑기에서 안 나오는 것: 업적 옷(ach)·단골 옷(npc)·김제빵 차림(kimch). 옷장에서 따로 모아 보임
for (const it of ITEMS) if (!it.pool) it.pool = it.ach || it.npc ? 'earn' : CATS[it.cat].pool;
export const ITEM = Object.fromEntries(ITEMS.map((it) => [it.id, it]));
// 🔴 신화 시리즈 탁구채 (docs/dev/paddle-myth.md, SQL 205). PADDLE_PAIR = 짝 신화 스매시(smash_○○)
export const MYTH_PADDLES = ITEMS.filter((it) => it.cat === 'paddle' && it.grade === 'myth');
export const PADDLE_PAIR = { katana: 'samurai', revolver: 'western', gauntlet: 'meteor', keytar: 'neon' };
ITEM.kd_smash = { id: 'kd_smash', name: 'kd_smash', grade: 'rare', cat: 'smash', fx: 'blackout' }; // 10단계 김제빵만 쓰는 스매시 (목록·서버에 없음)

// 장착 정보(equip = { paddle: 'paddle_blue', ... })에서 카테고리의 아이템
export const equipped = (equip, cat) => { const it = ITEM[equip?.[cat]]; return it && it.cat === cat ? it : ITEM[DEFAULTS[cat]]; }; // 칸이 바뀐 아이템(영웅 가면 head → acc)은 옛 칸에서 무시
// 💥 이 사람의 스매시 연출 키 (남이 보낸 장착 정보도 목록에 있는 것만)
export const smashFx = (equip) => { const it = ITEM[equip?.smash]; return it?.cat === 'smash' ? it.fx : 'basic'; };
// 고른 감정표현 4칸 (equip.emote) → [아이템 id | null] ×4. 남이 보낸 값도 이걸로 걸러 씀(목록에 있는 감정표현만, 같은 것 두 번 X)
export function emoteSlots(equip) {
  const raw = Array.isArray(equip?.emote) ? equip.emote : [];
  const seen = new Set();
  return Array.from({ length: EMOTE_SLOTS }, (_, i) => {
    const id = raw[i];
    if (typeof id !== 'string' || ITEM[id]?.cat !== 'emote' || seen.has(id)) return null;
    seen.add(id);
    return id;
  });
}

// 🎣 이 사람의 낚싯대·찌 id (남이 보낸 것도 목록에 있는 것만, 기본이면 null → makeRod·makeBobber가 기본 모양)
export const gearOf = (equip) => { const f = (c) => { const it = equipped(equip, c); return it.gear ? it.id : null; }; return { rod: f('rod'), bob: f('bob') }; };

// 캐릭터에 꾸미기 적용 (scene.js의 makeCharacter). 매 프레임 불려도 바뀐 게 없으면 아무것도 안 한다
export function applyLook(char, equip) {
  char.carry = equip?.carry === 'rod' || equip?.carry === 'bare' ? equip.carry : null; // ✋ 평소 손에 드는 것 (carry.js)
  char.gear = gearOf(equip); // 🎣 낚싯대·찌는 여기서 안 만들고 id만 (선착장 낚싯대 ui/fishing.js · '강태공' emotes.js가 씀)
  const b = equipped(equip, 'body');
  if (char.userData?.body !== b.id) {
    char.userData = { ...char.userData, body: b.id };
    char.setOutfit(b.outfit ? makeOutfit(b.outfit, char) : null);
  }
  const h = equipped(equip, 'head');
  if (char.userData?.head !== h.id) {
    char.userData = { ...char.userData, head: h.id };
    char.setHat(h.hat ? makeHat(h.hat, char) : null);
  }
  const f = equipped(equip, 'face');
  if (char.userData?.face !== f.id) {
    char.userData = { ...char.userData, face: f.id };
    char.setFace(f.face ? makeFace(f.face) : null);
  }
  const a = equipped(equip, 'acc');
  if (char.setAcc && char.userData?.acc !== a.id) {
    char.userData = { ...char.userData, acc: a.id };
    char.setAcc(a.acc ? makeAcc(a.acc, char) : null);
  }
  const p = equipped(equip, 'paddle');
  if (char.userData?.paddle === p.id) return;
  char.userData = { ...char.userData, paddle: p.id };
  char.sound = p.sound || null; // 칠 때 소리 (game.js → audio.playHit)
  char.fx = isHigh(p.grade) ? p.model : null; // 칠 때 효과 (scene.js의 hitFx → fx.js)
  if (p.model) char.setPaddleModel(makePaddle(p));
  else {
    char.setPaddleModel(null);
    char.setPaddle({ color: p.color, emissive: p.emissive || '#000000', glow: p.glow || 0 });
  }
}

// 탁구채 하나 만들기 (아이템 또는 id, 모양은 paddles.js)
export function makePaddle(item) {
  const it = typeof item === 'string' ? ITEM[item] : item;
  return makePaddleModel(it);
}
export { PADDLE_MODELS };

const lam = (color, opts = {}) => new THREE.MeshLambertMaterial({ color, ...opts });
function mesh(geo, m, x = 0, y = 0, z = 0, parent) {
  const o = new THREE.Mesh(geo, m);
  o.position.set(x, y, z);
  if (parent) parent.add(o);
  return o;
}

/* ───────────── 목록 화면용 작은 그림 ───────────── */
// 탁구채는 3D 모양을 작은 그림으로 찍어 둔다 (처음 한 번만)
let thumbR = null;
const thumbs = {};
// 3D 물체 하나를 투명 배경 그림(data URL)으로. lookY/dist: 몸처럼 세로로 긴 것은 가운데·거리를 정해 준다
//   view { y 볼 높이, h 보이는 높이(m), x 옆, up 내려다보기(도), lit 뒤·옆 빛 } = 아이템마다 맞춘 자리 (SERIES_VIEW)
export function snap(obj, px, lookY, dist, near = 1, view = null) { // 감정표현 그림(src/emoteThumb.js)도 씀
  if (!thumbR) {
    const canvas = document.createElement('canvas');
    const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: true });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    const scene = new THREE.Scene();
    scene.add(new THREE.HemisphereLight('#ffffff', '#b98f62', 2.2));
    const sun = new THREE.DirectionalLight('#ffffff', 1.4);
    sun.position.set(1, 2, 3);
    scene.add(sun);
    const rims = [-1, 1].map((sx) => { const l = new THREE.DirectionalLight(sx < 0 ? '#dfe6ff' : '#ffe9d2', 0); l.position.set(sx * 3, 1.2, -1); scene.add(l); return l; }); // 어두운 옷의 가장자리 (view.lit일 때만)
    thumbR = { renderer, scene, rims, camera: new THREE.PerspectiveCamera(30, 1, 0.01, 10) };
  }
  const { renderer, scene, camera, rims } = thumbR;
  for (const l of rims) l.intensity = view?.lit || 0;
  renderer.setSize(px, px, false);
  scene.add(obj);
  obj.updateMatrixWorld(true);
  if (view) {
    const d = view.h / 2 / Math.tan(Math.PI / 12), a = (view.up || 0) * Math.PI / 180, x = view.x || 0;
    camera.position.set(x, view.y + Math.sin(a) * d, Math.cos(a) * d);
    camera.lookAt(x, view.y, 0);
  } else if (lookY != null) {
    camera.position.set(0, lookY + 0.2, dist * 1.9);
    camera.lookAt(0, lookY, 0);
  } else {
    // 크기는 실제 부품만 잰다 (전설 탁구채의 효과용 그림은 빼고)
    const box = new THREE.Box3(), bb = new THREE.Box3();
    obj.traverseVisible((o) => { // 숨겨 둔 것(전설 탁구대의 지니 등)은 크기에서 뺀다
      if (!o.isMesh || o.userData.fxKeep) return;
      if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
      box.union(bb.copy(o.geometry.boundingBox).applyMatrix4(o.matrixWorld));
    });
    const c = box.getCenter(new THREE.Vector3()), size = box.getSize(new THREE.Vector3()).length();
    camera.position.set(c.x, c.y, c.z + size * 1.9 * near);
    camera.far = Math.max(10, size * 4); camera.updateProjectionMatrix(); // 큰 물건(탁구대)도 안 잘리게
    camera.lookAt(c);
  }
  renderer.setClearColor(0x000000, 0);
  renderer.render(scene, camera);
  const url = renderer.domElement.toDataURL();
  scene.remove(obj);
  obj.traverse((o) => {
    if (o.geometry && !isShared(o.geometry)) o.geometry.dispose();
    for (const mt of [].concat(o.material || [])) { if (mt.map && !isShared(mt.map)) mt.map.dispose(); if (!isShared(mt)) mt.dispose(); }
  });
  return url;
}
const THUMB_VIEW = { katana: [0, -0.1, -0.78, 0.74], revolver: [0.1, 1.15, 0.12, 0.78], gauntlet: [-0.1, -0.35, 0.25, 0.8], keytar: [-0.1, 2.85, 0.6, 0.8] }; // 신화 탁구채: 기울기 x·y·z, 다가가기(1 = 보통)
export function paddleImage(it, px = 128) {
  const key = it.id + '/' + px;
  if (thumbs[key] != null) return thumbs[key];
  try {
    const m = makePaddle(it);
    const v = THUMB_VIEW[it.model] || [-0.15, -0.45, 0.35, 1];
    m.rotation.set(v[0], v[1], v[2]);
    thumbs[key] = snap(m, px, null, 0, v[3]);
  } catch {
    thumbs[key] = '';
  }
  return thumbs[key];
}

// ❄️△⚔️🤠🎣🌃☄️ 시리즈 꾸미기의 목록 그림 자리 (cosmetics-series.md 7장 ①): turn = 정면에서 돌린 정도, 나머지는 snap의 view
const SERIES_VIEW = {
  body_myth_winter: { turn: 0.4, y: 0.62, h: 1.34, up: 6, lit: 1 },
  body_myth_triangle: { turn: 0.3, y: 0.62, h: 1.34, up: 6, lit: 3 },
  body_series_samurai: { turn: 0.4, y: 0.62, h: 1.34, up: 6, lit: 4 },
  body_series_western: { turn: 0.35, y: 0.62, h: 1.34, up: 6, lit: 1.5 },
  body_series_fishing: { turn: 0.35, y: 0.62, h: 1.34, up: 6, lit: 0.6 },
  body_series_neon: { turn: 0.35, y: 0.62, h: 1.34, up: 6, lit: 3.5 },
  body_series_meteor: { turn: 0.35, y: 0.62, h: 1.34, up: 6, lit: 2.5 },
  head_series_winter: { turn: 0.35, y: 0.09, h: 0.56, up: 8, lit: 0.8 },
  head_series_triangle: { turn: 0.35, y: 0.09, h: 0.56, up: 8, lit: 2 },
  head_series_samurai: { turn: 0.4, y: 0.03, h: 0.72, up: 16, lit: 3 },
  head_series_western: { turn: 0.5, y: 0.03, h: 0.68, up: 14, lit: 1.5 },
  head_series_fishing: { turn: 0.4, y: 0.05, h: 0.56, up: 8, lit: 0.6 },
  head_series_neon: { turn: 0.5, y: 0.03, h: 0.52, up: 8, lit: 2.5 },
  head_series_meteor: { turn: 0.35, y: 0.1, h: 0.6, up: 8, lit: 2 },
  acc_series_winter: { turn: 0.45, y: 0, h: 0.36, up: 4, lit: 0.5 },
  acc_series_triangle: { turn: 0.3, y: 0, h: 0.36, up: 4, lit: 1 },
  acc_series_samurai: { turn: 2.5, y: 0.82, h: 1, up: 8, lit: 1 },
  acc_series_western: { turn: 0.35, y: -0.03, h: 0.4, up: 4, lit: 0.6 },
  acc_series_fishing: { turn: 0.25, y: 1.1, h: 0.56, x: 0.13, up: 6, lit: 0.6 },
  acc_series_neon: { turn: 0.35, y: 0, h: 0.4, up: 4, lit: 1 },
  acc_series_meteor: { turn: 2.7, y: 0.8, h: 1.05, x: -0.07, up: 8, lit: 1.5, fx: true },
};
// 몸은 옷 입은 몸통 + 흰 머리를 비스듬히 찍는다
export function outfitImage(it, px = 128) {
  const key = it.id + '/' + px;
  if (thumbs[key] != null) return thumbs[key];
  try {
    const o = it.outfit ? makeOutfit(it.outfit, { swingT: -1, group: new THREE.Group() }) : null;
    const g = new THREE.Group();
    if (o) { g.add(o.group); if (o.update) for (let i = 0; i < 10; i++) o.update(1 + i / 30, 1 / 30); }
    else mesh(new THREE.CapsuleGeometry(0.18, 0.62, 6, 16), lam('#f6f5f1'), 0, 0.5, 0, g);
    if (!o?.hideHead) mesh(new THREE.SphereGeometry(0.16, 20, 14), lam('#f6f5f1'), 0, 1.17, 0, g);
    if (!o?.ownArms) for (const sx of [-1, 1]) mesh(new THREE.SphereGeometry(HAND_R, 16, 12), lam('#f6f5f1'), sx * 0.27, 0.8, -0.1, g); // 떠 있는 손 (hands.md, 팔 있는 옷은 없음)
    const v = SERIES_VIEW[it.id];
    g.rotation.y = Math.PI + (v ? v.turn : 0.45); // 앞(-z)이 카메라 쪽으로, 살짝 비스듬히
    thumbs[key] = snap(g, px, 0.66, 1.2, 1, v);
  } catch {
    thumbs[key] = '';
  }
  return thumbs[key];
}

// 머리 아이템: 흰 머리 + 모자를 비스듬히 앞에서 (전설 효과 그림은 빼고)
const headBall = (g) => mesh(new THREE.SphereGeometry(0.16, 24, 18), lam('#f6f5f1'), 0, 0, 0, g);
export function headImage(it, px = 128) {
  const key = it.id + '/' + px;
  if (thumbs[key] != null) return thumbs[key];
  try {
    const g = new THREE.Group();
    headBall(g);
    const h = it.hat ? makeHat(it.hat, { swingT: -1 }) : null;
    if (h) { g.add(h.group); if (h.update) for (let i = 0; i < 10; i++) h.update(1 + i / 30, 1 / 30); }
    g.traverse((o) => { if (o.isSprite || o.userData.fx) o.visible = false; });
    // 불꽃 머리는 불꽃이 곧 모양이라 보이게 둔다
    if (it.hat === 'flame') g.traverse((o) => { if (o.isMesh && o.userData.fx) o.visible = true; });
    const v = SERIES_VIEW[it.id];
    g.rotation.set(v ? 0 : 0.18, Math.PI + (v ? v.turn : 0.45), 0);
    thumbs[key] = snap(g, px, null, 0, 1, v);
  } catch {
    thumbs[key] = '';
  }
  return thumbs[key];
}
// 얼굴: 흰 머리 정면 (얼굴 그림)
export function faceImage(it, px = 128) {
  const key = it.id + '/' + px;
  if (thumbs[key] != null) return thumbs[key];
  try {
    const g = new THREE.Group();
    headBall(g);
    const f = it.face ? makeFace(it.face) : null;
    if (f) { g.add(f.group); f.group.traverse((o) => { if (o.isSprite || (o.userData.fx)) o.visible = false; }); }
    g.rotation.set(0.08, Math.PI + 0.15, 0);
    thumbs[key] = snap(g, px);
  } catch {
    thumbs[key] = '';
  }
  return thumbs[key];
}
// 악세사리: 흰 머리(또는 attach:'body'면 몸+머리) + 3D 악세사리를 살짝 비스듬히 정면에서 (입체감이 잘 보이게)
export function accImage(it, px = 128) {
  const key = it.id + '/' + px;
  if (thumbs[key] != null) return thumbs[key];
  try {
    const g = new THREE.Group();
    const a = it.acc ? makeAcc(it.acc, { swingT: -1 }) : null, v = SERIES_VIEW[it.id];
    if (a?.attach === 'body') {
      mesh(new THREE.CapsuleGeometry(0.18, 0.62, 6, 16), lam('#f6f5f1'), 0, 0.5, 0, g);
      if (!a.hideHead) mesh(new THREE.SphereGeometry(0.16, 20, 14), lam('#f6f5f1'), 0, 1.17, 0, g);
      g.add(a.group);
      if (a.update) for (let i = 0; i < 10; i++) a.update(1 + i / 30, 1 / 30);
      if (!v?.fx) g.traverse((o) => { if (o.isSprite || o.userData.fx) o.visible = false; }); // 운석 궤도는 효과가 곧 모양
      g.rotation.y = Math.PI + (v ? v.turn : 0.45);
      thumbs[key] = snap(g, px, 0.66, 1.2, 1, v);
      return thumbs[key];
    }
    if (!a?.hideHead) headBall(g);
    if (a) { g.add(a.group); if (a.update) for (let i = 0; i < 10; i++) a.update(1 + i / 30, 1 / 30); }
    g.traverse((o) => { if (o.isSprite || o.userData.fx) o.visible = false; });
    g.rotation.set(v ? 0 : 0.1, Math.PI + (v ? v.turn : 0.32), 0);
    thumbs[key] = snap(g, px, null, 0, 1, v);
  } catch {
    thumbs[key] = '';
  }
  return thumbs[key];
}

// 탁구공은 비스듬히 내려다본 3D 모양 (전설의 반짝이 그림은 빼고 공만)
export function ballImage(it, px = 128) {
  const key = it.id + '/' + px;
  if (thumbs[key] != null) return thumbs[key];
  try {
    const b = makeBall(it.ball);
    b.rotation.x = 0.3;
    const zero = new THREE.Vector3();
    for (let i = 0; i < 10; i++) b.userData.tick(1 + i / 30, 1 / 30, { vel: zero, smash: false });
    b.traverse((o) => { if (o.isSprite) o.visible = false; });
    thumbs[key] = snap(b, px);
  } catch {
    thumbs[key] = '';
  }
  return thumbs[key];
}

// 배경 그림: public/arenas/<arena>.jpg (경기 화면을 찍어 둔 것)
const ARENA_IMG = (import.meta.env?.BASE_URL || '/') + 'arenas/';
export const arenaOf = (look) => equipped(look, 'bg').arena;
export const ballOf = (look) => equipped(look, 'ball').ball;
export const tableOf = (look) => equipped(look, 'table').table;

// 탁구대는 비스듬히 내려다본 모양 (옆 소품까지)
export function tableImage(it, px = 128) {
  const key = it.id + '/' + px;
  if (thumbs[key] != null) return thumbs[key];
  try {
    const t = makeTable(it.table);
    for (let i = 0; i < 4; i++) t.userData.tick?.(1 + i * 0.04, 0.04, null, {}); // 움직이는 탁구대: 한 번 그려 둠
    t.rotation.y = -0.65;
    const g = new THREE.Group();
    g.add(t);
    g.rotation.x = 0.62;
    thumbs[key] = snap(g, px);
  } catch {
    thumbs[key] = '';
  }
  return thumbs[key];
}

// 미리 찍어 둔 목록 그림 (npm run thumbs → src/thumbs/<id>.webp). 있으면 바로 쓰고, 없으면 그 자리에서 3D로 찍는다
// (예전엔 카테고리를 처음 누를 때 수십 개를 한꺼번에 찍느라 화면이 1초쯤 멈췄다)
const THUMB_FILES = import.meta.glob('./thumbs/*.webp', { eager: true, query: '?no-inline', import: 'default' });
const GEAR_FILES = import.meta.glob('./thumbs/gear/*.webp', { eager: true, query: '?no-inline', import: 'default' });
const thumbFile = (id) => THUMB_FILES[`./thumbs/${id}.webp`] || GEAR_FILES[`./thumbs/gear/${id}.webp`];

export function swatch(it) {
  if (it.cat === 'bg') return `<img class="sw img bg" src="${ARENA_IMG}${it.arena}.jpg" alt="" />`;
  const file = thumbFile(it.id);
  if (file) return it.grade === 'myth' && (it.cat === 'smash' || it.cat === 'emote' || it.cat === 'body') ? `<span class="myth-shine"><img class="sw img" src="${file}" alt="" /></span>` : `<img class="sw img" src="${file}" alt="" />`; // 👑 신화 스매시·감정표현·몸 = 빛이 스쳐 지나감 (dress.css)
  if (it.cat === 'smash') return `<img class="sw img" src="${smashImage(it)}" alt="" />`;
  if (it.cat === 'emote' && it.grade === 'myth') return mythicEmoteSwatchHtml(it);
  if (it.cat === 'emote') return `<span class="sw emote">${it.no}</span>`; // 그림이 없으면 번호 (npm run thumbs로 포즈 그림)
  if (it.cat === 'ball') {
    const src = ballImage(it);
    if (src) return `<img class="sw img" src="${src}" alt="" />`;
  }
  if (it.cat === 'table') {
    const src = tableImage(it);
    if (src) return `<img class="sw img" src="${src}" alt="" />`;
  }
  if (it.cat === 'head' || it.cat === 'face' || it.cat === 'acc') {
    const src = (it.cat === 'head' ? headImage : it.cat === 'face' ? faceImage : accImage)(it);
    if (src) return `<img class="sw img" src="${src}" alt="" />`;
  }
  if (it.cat === 'body') {
    const src = outfitImage(it);
    if (src) return `<img class="sw img" src="${src}" alt="" />`;
  }
  if (it.cat === 'paddle') {
    const src = paddleImage(it);
    if (src) return `<img class="sw img" src="${src}" alt="" />`;
    const glow = it.glow ? `box-shadow: 0 0 10px ${it.emissive}, inset 0 0 0 3px rgba(255,255,255,.35);` : '';
    return `<span class="sw paddle" style="--c:${it.color || '#ccc'};${glow}"></span>`;
  }
  return '<span class="sw">?</span>';
}
