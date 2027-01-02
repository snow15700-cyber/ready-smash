// 🎂 오픈 한 달 기념 도장판 — 2단계 화면 (docs/dev/anniversary.md 6장, A안 종이 도장판 사용자 확정 12/16)
//  · 광장: 오늘의 미션 카드 아래 한 줄 '🎂 한 달 도장판 ▬ 7/16 ›' → 누르면 창
//  · 창: 크림색 종이 위 4×4 칸(줄 = 쉬움·보통·보통·어려움) + 다 한 칸은 빨간 '참 잘했어요' 도장 + 아래 보상 줄(4·8·12·16칸)
//  · 칸을 누르면 흰 말풍선: 설명 + 진행 + 바로 가기. 탁구·대어잡이 칸은 ⚡ 빠른 매치(6-1) — 모집이 있으면 참가, 없으면 내가 방장
//  · 창 맨 위 주황 띠: 지금 빠른 매치 모집이 내가 아직 못 찍은 칸에 맞으면 '참가하기'
//  · 서버 = account.js annivGet·annivClaim (SQL 128). 숫자·기간 = src/anniv/rules.js
import { account, annivClaim, annivGet } from '../account.js';
import { ANNIV_CLAIM_END, ANNIV_END, ANNIV_START, ANNIV_STAMPS, ANNIV_TIERS, annivOn } from '../anniv/rules.js';
import { playUI } from '../audio.js';
import { SEASON_XMAS } from '../xmas/flag.js';
import { hud } from './hud.js';
import { meHooks, renderMe, updAutoIsDone } from './login.js';
import { newsOpen } from '../xmas/news.js';
import { news3Open } from './news3.js';
import { renderFreeGacha } from './freeGacha.js';
import { addon, plazaApi } from './plazaAddons.js';
import { QM_ON, qmFor, qmGo } from './quickMatch.js';
import { IS_MOBILE, $, esc } from './state.js';
import { iconize } from '../emojiIcons.js';
import { QUIET } from '../quietTag.js';

// ── 칸 글자 (순서 = rules.js ANNIV_STAMPS) ──
// go: 바로 가기 종류 — qm(빠른 매치 종류들) · fn(그 장소로) · gotxt = 버튼 글자
const QM_PP = (kinds) => ({ qm: kinds });
const TXT = {
  ai20: { ic: '🍞', name: '김제빵 랠리 20번', desc: '김제빵 탁구대에서 혼자 하기로, 한 번에 20번 넘게 주고받아요.', gotxt: '김제빵 탁구대로 가기', fn: () => plazaApi.kim?.() },
  cat_care: { ic: '🐱', name: '고양이 밥·쓰다듬기', desc: '선착장 고양이를 눌러 밥을 주거나 쓰다듬어요.', gotxt: '고양이에게 가기', fn: () => addon('cats')?.goNear?.() || say('선착장 쪽 고양이를 찾아 눌러 보세요') },
  food: { ic: '🍢', name: '푸드트럭 음식 먹기', desc: '간식 트럭에서 음식(커피·에이드·붕어빵·핫도그·캔)을 사 먹어요.', gotxt: '푸드트럭으로 가기', fn: () => plazaApi.spot?.('truck') },
  fish_sell: { ic: '🐟', name: '횟집에 물고기 팔기', desc: '잡은 물고기를 선착장 횟집에 팔아요.', gotxt: '횟집으로 가기', fn: () => plazaApi.spot?.('market') },
  duo: { ic: '🏓', name: '2대2 한 판', desc: '탁구 복식(2대2)을 끝까지 한 판 해요.', ...QM_PP(['double']) },
  cheer3: { ic: '👏', name: '관전하며 응원 3번', desc: '다른 사람 경기를 관전하면서 응원 버튼을 3번 눌러요.', gotxt: '경기 중인 탁구대로 가기', fn: () => plazaApi.watchAny?.() || say('지금은 경기 중인 탁구대가 없어요') },
  wish: { ic: '🎄', name: '소원 한 번 빌기', desc: '광장 가운데 트리에 소원을 달아요.', gotxt: '트리로 가기', fn: () => goTree() },
  like3: { ic: '💗', name: '소원 공감 3번', desc: '트리에 달린 다른 사람 소원에 💗 공감을 3번 눌러요.', gotxt: '트리로 가기', fn: () => goTree() },
  cm_ride: { ic: '🚗', name: '퇴근길·소풍길 45초', desc: '주차장(09시까지 출근하세요)에서 퇴근길과 소풍길을 한 판에 45초 넘게 버텨요.', gotxt: '주차장으로 가기', fn: () => plazaApi.spot?.('parking'), unit: '초' },
  snow5: { ic: '❄️', name: '꽉 모은 눈덩이 5번', desc: '❄️ 눈싸움에서 꾹 눌러 눈덩이를 끝까지(금빛) 키운 뒤 친구를 맞혀 쓰러뜨려요.', gotxt: '눈싸움 켜기', fn: () => goSnow() },
  netcut: { ic: '📸', name: '사진 4장 → 네컷', desc: '📸 사진을 4장 넘게 찍고, 앨범에서 🖼️ 네컷을 만들어요.', gotxt: '사진 찍으러 가기', fn: () => $('btn-photo')?.click() },
  bf_home: { ic: '🐋', name: '대어잡이 귀항 성공', desc: '친구와 배를 타고 대어를 잡아 항구로 돌아와요.', ...QM_PP(['bf']) },
  neon60: { ic: '🌃', name: '네온 출근길 60초', desc: '09시 🌃 네온 출근길에서 60초 넘게 버텨요. (다른 코스 2개를 깨면 열려요)', gotxt: '주차장으로 가기', fn: () => plazaApi.spot?.('parking'), unit: '초' },
  bf_act3: { ic: '🐋', name: '대어잡이 3막 클리어', desc: '대어잡이에서 3막까지 버티고 귀항해요. 선원 3명이면 훨씬 쉬워요.', ...QM_PP(['bf']) },
  rally30: { ic: '🏓', name: '사람과 랠리 30번', desc: '사람과 하는 경기에서 한 번에 30번 넘게 주고받아요. 단식·복식 모두 돼요.', ...QM_PP(['single', 'double']) },
  cat_heart: { ic: '🐱', name: '고양이 하트 한 칸', desc: '고양이 한 마리의 하트를 한 칸 올려요. 며칠 동안 밥·쓰다듬기를 해 보세요. (6마리 모두 ♥5면 바로 도장)', gotxt: '고양이에게 가기', fn: () => addon('cats')?.goNear?.() || say('선착장 쪽 고양이를 찾아 눌러 보세요') },
};
const ROWS = [['e', '쉬움'], ['n', '보통'], ['n', '보통'], ['h', '어려움']];
const say = (t) => { hud.toast(t, 2600); return true; };
function goTree() {
  if (!SEASON_XMAS || !plazaApi.spot?.('xmas_tree')) say('트리는 크리스마스 동안 광장 가운데에 있어요');
}
function goSnow() {
  const b = $('btn-xmas-snow');
  if (!b) { say('눈싸움은 겨울 동안 광장 아래 ❄️ 버튼으로 켜요'); return; }
  if (!b.classList.contains('on')) b.click();
  say('바닥이나 친구를 꾹 눌러 눈덩이를 금빛까지 키운 뒤 놓아요');
}

// ── 지금 상태 ──
const nowMs = () => Date.now();
const showing = () => nowMs() >= ANNIV_START && nowMs() < ANNIV_CLAIM_END; // 광장 줄: 12/16 ~ 12/28 (12/26부터는 보상 받기만)
const stampOpen = () => nowMs() < ANNIV_END;
const data = () => (account.loggedIn && account.anniv?.status === 'ok' ? account.anniv : null);
function stampsOf(d) {
  return ANNIV_STAMPS.map((s) => {
    const v = d?.stamps?.find((x) => x.id === s.id);
    return { id: s.id, goal: s.goal, cur: v?.cur ?? 0, done: !!v?.done };
  });
}
const countOf = (d) => (d ? +d.count || 0 : 0);
const gotOf = (d) => new Set((d?.got || []).map((g) => +(g?.tier ?? g))); // 서버 = 받은 단계 번호 목록 [1, 2]

// ── 서버에서 불러오기 (광장에 있으면 1분마다 · 창을 열 때마다) ──
let loadedAt = 0, loading = null, loadedFor = null;
function checkWho() { // 다른 계정으로 바뀌면 지난 사람 도장판을 버림
  const who = account.loggedIn ? account.player?.id ?? account.nick : null;
  if (who !== loadedFor) { loadedFor = who; account.anniv = null; loadedAt = 0; }
}
function load(force = false) {
  checkWho();
  if (!account.loggedIn || !showing()) return Promise.resolve();
  if (loading) return loading;
  if (!force && Date.now() - loadedAt < 60e3) return Promise.resolve(); // 서버 준비 전(실패)이어도 1분에 한 번만
  loading = annivGet().then((r) => { loadedAt = Date.now(); if (r?.status !== 'ok') account.anniv = null; }).finally(() => { loading = null; renderAnniv(); if (open) draw(); });
  return loading;
}

const quiet = (h) => (QUIET() ? iconize(h.replace(/🍢/g, '☕')) : h); // 🌙 조용한 화면: 컬러 이모지 대신 선 아이콘 (design.md 4-10장)

// ── 스타일 ──
const css = document.createElement('style');
css.textContent = `
#lobby button.lb-anniv { display: flex; align-items: center; gap: 7px; width: 100%; margin-top: 6px; padding: 7px 10px; border-radius: 11px; box-sizing: border-box;
  background: rgba(250,185,91,.16); border: 1px solid rgba(250,185,91,.55); color: #fff; font: 800 12.5px var(--font-ui); cursor: pointer; text-align: left; box-shadow: none; transform: none; }
#lobby button.lb-anniv:hover { background: rgba(250,185,91,.26); }
.lb-anniv .la-pb { flex: 1; min-width: 30px; height: 6px; border-radius: 3px; background: rgba(255,255,255,.16); overflow: hidden; }
.lb-anniv .la-pb b { display: block; height: 100%; border-radius: 3px; background: #FAB95B; }
.lb-anniv .la-n { white-space: nowrap; }
.lb-anniv.claim { animation: laPulse 1.6s ease-in-out infinite; }
.lb-anniv .la-dot { background: #D7262E; color: #fff; font-size: 10.5px; padding: 1px 6px; border-radius: 999px; white-space: nowrap; }
@keyframes laPulse { 50% { box-shadow: 0 0 0 3px rgba(250,185,91,.45); } }
#anniv { position: fixed; inset: 0; z-index: 240; display: grid; place-items: center; background: rgba(8,14,28,.45); }
#anniv.hidden { display: none; }
#anniv .an-win { zoom: var(--ui-scale, 1); position: relative; width: 900px; max-width: calc((100vw - 16px) / var(--ui-scale, 1)); max-height: calc((100vh - 16px) / var(--ui-scale, 1)); overflow: auto;
  border-radius: 22px; background: rgba(33,52,72,.94); border: 1px solid rgba(234,224,207,.35); box-shadow: 0 24px 60px rgba(0,0,0,.45); color: #fff; font-family: var(--font-ui); }
html:not(.lite-glass) #anniv .an-win { background: rgba(33,52,72,.86); backdrop-filter: blur(14px); -webkit-backdrop-filter: blur(14px); }
#anniv .an-hd { display: flex; align-items: center; gap: 12px; padding: 18px 22px 10px; }
#anniv .an-hd h2 { margin: 0; color: #fff; font-size: 22px; font-weight: 800; letter-spacing: -.3px; }
#anniv .an-sub { font-size: 13px; color: #94B4C1; font-weight: 600; margin-top: 2px; }
#anniv .an-cnt { margin-left: auto; font-weight: 800; font-size: 15px; background: rgba(250,185,91,.16); color: #FAB95B; padding: 6px 12px; border-radius: 999px; border: 1px solid rgba(250,185,91,.45); white-space: nowrap; }
#anniv button.an-x { width: 32px; height: 32px; padding: 0; border-radius: 50%; background: rgba(255,255,255,.1); color: #cfd9e2; font-size: 16px; flex: none; box-shadow: none; }
#anniv .an-note { margin: 0 22px 10px; padding: 9px 14px; border-radius: 12px; background: rgba(255,255,255,.08); font-size: 13.5px; font-weight: 700; }
#anniv .an-qbar { margin: 0 22px 10px; display: flex; align-items: center; gap: 10px; padding: 9px 14px; border-radius: 12px; background: rgba(255,138,31,.16); border: 1px solid rgba(255,138,31,.6); font-size: 13.5px; font-weight: 700; }
#anniv .an-qbar button { margin-left: auto; flex: none; background: #FF8A1F; padding: 6px 14px; border-radius: 999px; font-weight: 800; font-size: 12.5px; color: #fff; box-shadow: none; }
#anniv .an-paper { position: relative; margin: 4px 22px 12px; background: #EAE0CF; border-radius: 16px; padding: 14px 14px 14px 70px; color: #2b2a33;
  background-image: radial-gradient(rgba(0,0,0,.035) 1px, transparent 1px); background-size: 6px 6px; }
#anniv .an-row { display: grid; grid-template-columns: repeat(4, 1fr); gap: 10px; margin-bottom: 10px; position: relative; }
#anniv .an-row:last-child { margin-bottom: 0; }
#anniv .an-rl { position: absolute; left: -60px; top: 50%; transform: translateY(-50%); width: 50px; text-align: center; }
#anniv .an-tag { display: inline-block; font-size: 11px; font-weight: 700; padding: 2px 7px; border-radius: 999px; color: #fff; }
#anniv .t-e { background: #2f7d5b; } #anniv .t-n { background: #b07a1f; } #anniv .t-h { background: #a5303a; }
#anniv button.an-cell { all: unset; box-sizing: border-box; display: block; height: 92px; border-radius: 12px; background: #fff8ec; border: 2px dashed #cdbfa6; position: relative; padding: 9px 10px; overflow: hidden; cursor: pointer; color: #2b2a33; font-family: var(--font-ui); }
#anniv button.an-cell:hover { background: #fffdf6; }
#anniv button.an-cell.on { border-style: solid; border-color: #e3b9a3; }
#anniv button.an-cell.sel { outline: 3px solid #1F4E9C; outline-offset: 2px; }
#anniv button.an-cell.qmhit { border-color: #FF8A1F; border-style: solid; }
#anniv .an-cell .ic { font-size: 24px; line-height: 1; }
#anniv .an-cell .lb { font-size: 13px; font-weight: 700; margin-top: 5px; line-height: 1.25; letter-spacing: -.3px; }
#anniv .an-cell .pg { position: absolute; right: 9px; top: 9px; font-size: 11px; font-weight: 800; color: #8a7b62; }
#anniv .an-cell .st { position: absolute; right: -6px; bottom: -8px; width: 74px; height: 74px; border-radius: 50%; border: 4px solid rgba(215,38,46,.85); box-sizing: border-box;
  color: rgba(215,38,46,.9); display: grid; place-items: center; transform: rotate(-14deg); font-weight: 800; font-size: 13px; text-align: center; line-height: 1.1; box-shadow: inset 0 0 0 2px rgba(215,38,46,.35); }
#anniv .an-pop { position: absolute; z-index: 5; width: 260px; background: #fff; color: #2b2a33; border-radius: 14px; padding: 12px 14px; box-shadow: 0 10px 30px rgba(0,0,0,.3); font-size: 13px; line-height: 1.45; }
#anniv .an-pop::after { content: ''; position: absolute; left: var(--ax, 24px); top: -8px; border: 8px solid transparent; border-top: none; border-bottom-color: #fff; }
#anniv .an-pop.up::after { top: auto; bottom: -8px; border-bottom: none; border-top: 8px solid #fff; }
#anniv .an-pop b { font-size: 14px; }
#anniv .an-pop .pr { font-weight: 800; color: #1F4E9C; }
#anniv .an-pop .ok { font-weight: 800; color: #D7262E; }
#anniv .an-pop button.go { display: inline-block; margin-top: 8px; background: #1F4E9C; color: #fff; font-weight: 800; font-size: 12px; padding: 6px 12px; border-radius: 999px; box-shadow: none; }
#anniv .an-pop button.go.qm { background: #FF8A1F; }
#anniv .an-pop .an-or { font-size: 12px; color: #5a6570; margin-top: 6px; }
#anniv .an-track { display: flex; align-items: flex-start; padding: 6px 26px 18px; }
#anniv .an-node { display: flex; flex-direction: column; align-items: center; width: 150px; flex: none; position: relative; }
#anniv .an-node .b { width: 58px; height: 58px; border-radius: 16px; display: grid; place-items: center; font-size: 28px; background: rgba(255,255,255,.08); border: 2px solid rgba(255,255,255,.18); box-sizing: border-box; }
#anniv .an-node.got .b { background: rgba(148,180,193,.25); border-color: #94B4C1; }
#anniv .an-node.can .b { background: rgba(215,38,46,.25); border-color: #ff6a70; box-shadow: 0 0 18px rgba(215,38,46,.55); }
#anniv .an-node.next .b { background: rgba(250,185,91,.2); border-color: #FAB95B; box-shadow: 0 0 18px rgba(250,185,91,.55); }
#anniv .an-node .n { font-weight: 800; font-size: 13px; margin-top: 6px; }
#anniv .an-node .r { font-size: 12px; color: #cdd8e0; margin-top: 2px; text-align: center; line-height: 1.35; }
#anniv .an-node button.btn { margin-top: 6px; font-size: 12px; font-weight: 800; padding: 5px 14px; border-radius: 999px; background: #D7262E; color: #fff; box-shadow: none; }
#anniv .an-node .done { margin-top: 6px; font-size: 12px; color: #94B4C1; font-weight: 700; }
#anniv .an-node .left { margin-top: 6px; font-size: 12px; color: #FAB95B; font-weight: 700; }
#anniv .an-bar { flex: 1; height: 6px; border-radius: 3px; background: rgba(255,255,255,.12); margin: 26px -40px 0; }
#anniv .an-bar > b { display: block; height: 100%; border-radius: 3px; background: linear-gradient(90deg, #94B4C1, #FAB95B); }
#anniv .an-foot { padding: 0 22px 16px; font-size: 12px; color: #94B4C1; text-align: center; }
#anniv .an-cell.fresh .st { animation: abSlam .45s cubic-bezier(.3,1.6,.5,1) both; }
/* 4단계 첫 접속 안내 창 */
#anniv-intro { position: fixed; inset: 0; z-index: 245; display: grid; place-items: center; background: rgba(8,14,28,.5); }
#anniv-intro.hidden { display: none; }
#anniv-intro .ai-win { zoom: var(--ui-scale, 1); position: relative; width: 480px; max-width: calc((100vw - 16px) / var(--ui-scale, 1)); max-height: calc((100vh - 16px) / var(--ui-scale, 1)); overflow: auto;
  border-radius: 22px; background: rgba(33,52,72,.95); border: 1px solid rgba(234,224,207,.35); box-shadow: 0 24px 60px rgba(0,0,0,.45); color: #fff; font-family: var(--font-ui); animation: aiPop .35s cubic-bezier(.3,1.4,.5,1) both; }
#anniv-intro .ai-top { position: relative; background: #EAE0CF; color: #2b2a33; padding: 22px 22px 16px; text-align: center;
  background-image: radial-gradient(rgba(0,0,0,.035) 1px, transparent 1px); background-size: 6px 6px; }
#anniv-intro .ai-cake { font-size: 46px; line-height: 1; }
#anniv-intro .ai-top h2 { margin: 8px 0 4px; font-size: 23px; font-weight: 800; letter-spacing: -.4px; color: #2b2a33; }
#anniv-intro .ai-top p { margin: 0; font-size: 13.5px; line-height: 1.55; font-weight: 600; color: #4a4a55; }
#anniv-intro .ai-st { position: absolute; right: 16px; top: 14px; width: 58px; height: 58px; border-radius: 50%; border: 3px solid rgba(215,38,46,.85); box-sizing: border-box;
  color: rgba(215,38,46,.9); display: grid; place-items: center; transform: rotate(14deg); font-weight: 800; font-size: 11px; line-height: 1.1; box-shadow: inset 0 0 0 2px rgba(215,38,46,.3); animation: abSlam .45s cubic-bezier(.3,1.6,.5,1) .35s both; }
#anniv-intro .ai-body { padding: 16px 22px 18px; font-size: 13.5px; line-height: 1.6; }
#anniv-intro .ai-body b.h { display: block; font-size: 16px; color: #FAB95B; margin-bottom: 4px; }
#anniv-intro .ai-tiers { display: grid; grid-template-columns: repeat(4, 1fr); gap: 6px; margin: 12px 0; }
#anniv-intro .ai-tiers div { background: rgba(255,255,255,.08); border: 1px solid rgba(255,255,255,.16); border-radius: 12px; padding: 7px 4px; text-align: center; font-size: 11.5px; line-height: 1.4; color: #cdd8e0; }
#anniv-intro .ai-tiers div b { display: block; font-size: 13px; color: #fff; }
#anniv-intro .ai-tiers div:last-child { border-color: #FAB95B; background: rgba(250,185,91,.16); }
#anniv-intro .ai-note { font-size: 12px; color: #94B4C1; }
#anniv-intro .ai-btns { display: flex; gap: 8px; margin-top: 14px; }
#anniv-intro .ai-btns button { flex: 1; padding: 10px; border-radius: 999px; font-weight: 800; font-size: 14px; box-shadow: none; }
#anniv-intro button.ai-go { background: #FF8A1F; color: #fff; flex: 2; }
#anniv-intro button.ai-later { background: rgba(255,255,255,.1); color: #cfd9e2; }
@keyframes aiPop { from { opacity: 0; transform: scale(.92); } to { opacity: 1; transform: scale(1); } }
/* 3단계 '쾅!' 알림 (화면 위 가운데) */
#anniv-bang { position: fixed; left: 50%; top: 64px; z-index: 300; pointer-events: none; zoom: var(--ui-scale, 1); transform: translateX(-50%);
  display: flex; align-items: center; gap: 14px; padding: 12px 22px 12px 14px; border-radius: 18px; background: #EAE0CF; color: #2b2a33; font-family: var(--font-ui);
  background-image: radial-gradient(rgba(0,0,0,.035) 1px, transparent 1px); background-size: 6px 6px;
  box-shadow: 0 14px 40px rgba(0,0,0,.4), 0 0 0 1px rgba(33,52,72,.25); animation: abIn .28s ease-out both; }
#anniv-bang.hidden { display: none; }
#anniv-bang.shake { animation: abShake .3s ease-out both; }
#anniv-bang.out { animation: abOut .35s ease-in both; }
#anniv-bang .ab-st { position: relative; flex: none; width: 66px; height: 66px; border-radius: 50%; border: 4px solid rgba(215,38,46,.9); box-sizing: border-box;
  color: rgba(215,38,46,.95); display: grid; place-items: center; font-weight: 800; font-size: 12px; line-height: 1.1; text-align: center;
  box-shadow: inset 0 0 0 2px rgba(215,38,46,.35); animation: abSlam .42s cubic-bezier(.3,1.6,.5,1) .18s both; }
#anniv-bang .ab-st i { position: absolute; width: 5px; height: 5px; border-radius: 50%; background: rgba(215,38,46,.8); opacity: 0; animation: abInk .5s ease-out .38s both; }
#anniv-bang .ab-tx { display: flex; flex-direction: column; gap: 2px; min-width: 0; }
#anniv-bang .ab-tx b { font-size: 17px; font-weight: 800; letter-spacing: -.3px; white-space: nowrap; }
#anniv-bang .ab-tx b em { font-style: normal; color: #D7262E; }
#anniv-bang .ab-tx span { font-size: 13px; font-weight: 700; color: #4a4a55; max-width: 340px; }
#anniv-bang .ab-tx .nx { color: #a8741a; }
#anniv-bang .ab-tx .nx.go { color: #D7262E; }
@keyframes abIn { from { opacity: 0; transform: translate(-50%, -18px); } to { opacity: 1; transform: translate(-50%, 0); } }
@keyframes abOut { to { opacity: 0; transform: translate(-50%, -14px); } }
@keyframes abShake { 0% { transform: translate(-50%, 0); } 25% { transform: translate(calc(-50% - 4px), 3px); } 50% { transform: translate(calc(-50% + 3px), -2px); } 75% { transform: translate(calc(-50% - 2px), 1px); } 100% { transform: translate(-50%, 0); } }
@keyframes abSlam { 0% { opacity: 0; transform: scale(2.6) rotate(-34deg); } 70% { opacity: 1; transform: scale(.92) rotate(-12deg); } 100% { opacity: 1; transform: scale(1) rotate(-14deg); } }
@keyframes abInk { 0% { opacity: .9; transform: translate(0, 0) scale(1); } 100% { opacity: 0; transform: translate(var(--dx), var(--dy)) scale(.4); } }
@media (max-width: 760px) {
  #anniv-bang { top: 52px; padding: 9px 14px 9px 10px; gap: 10px; max-width: calc(100vw - 20px); box-sizing: border-box; }
  #anniv-bang .ab-st { width: 50px; height: 50px; font-size: 9.5px; border-width: 3px; }
  #anniv-bang .ab-tx b { font-size: 15px; } #anniv-bang .ab-tx span { font-size: 12px; }
}
@media (max-width: 760px) {
  #anniv .an-hd { padding: 14px 14px 8px; flex-wrap: wrap; }
  #anniv .an-hd h2 { font-size: 18px; }
  #anniv .an-paper { margin: 4px 10px 10px; padding: 10px; }
  #anniv .an-rl { position: static; transform: none; width: auto; text-align: left; grid-column: 1 / -1; margin-bottom: -4px; }
  #anniv .an-row { gap: 6px; }
  #anniv button.an-cell { height: 78px; padding: 6px; }
  #anniv .an-cell .ic { font-size: 19px; } #anniv .an-cell .lb { font-size: 11px; }
  #anniv .an-cell .st { width: 44px; height: 44px; font-size: 8.5px; border-width: 3px; right: -5px; bottom: -6px; }
  #anniv .an-node .r .sep { display: none; } #anniv .an-node .r .fr { display: block; }
  #anniv .an-track { padding: 6px 8px 14px; } #anniv .an-node { width: auto; flex: 1; } #anniv .an-bar { display: none; }
  #anniv .an-node .r { font-size: 11px; }
  #anniv .an-qbar, #anniv .an-note { margin: 0 10px 8px; flex-wrap: wrap; }
}
`;
document.head.appendChild(css);

// ── 광장 한 줄 (오늘의 미션 카드 아래) ──
const line = Object.assign(document.createElement('button'), { id: 'lb-anniv', type: 'button', className: 'lb-anniv hidden' });
$('lb-missions')?.after(line);
export function renderAnniv() {
  checkWho();
  if (!showing()) { line.classList.add('hidden'); return; }
  if (account.loggedIn && !data()) { load(); line.classList.add('hidden'); return; } // 불러오는 중·서버 준비 전(SQL 128 실행 전)이면 숨김
  const d = data(), n = countOf(d), got = gotOf(d);
  const can = ANNIV_TIERS.some((t, i) => n >= t.need && !got.has(i + 1));
  line.classList.remove('hidden');
  line.classList.toggle('claim', can);
  const html = `${QUIET() ? '' : '<span data-emoji>🎂</span> '}한 달 도장판 <span class="la-pb"><b style="width:${(n / 16) * 100}%"></b></span>`
    + (can ? '<span class="la-dot">보상 받기</span>' : '')
    + `<span class="la-n">${account.loggedIn ? `${n}/16` : '로그인하면 참여'} ›</span>`;
  if (line.dataset.h !== html) { line.dataset.h = html; line.innerHTML = html; }
  load();
}
meHooks.push(renderAnniv);
line.addEventListener('click', () => { playUI('click'); openAnniv(); });
setInterval(() => { if (!document.hidden && !$('lobby').classList.contains('hidden')) renderAnniv(); }, 15e3);

// ── 창 ──
const box = Object.assign(document.createElement('div'), { id: 'anniv', className: 'hidden' });
document.body.appendChild(box);
let open = false, sel = null, busy = false;
export function openAnniv() {
  open = true; sel = null;
  box.classList.remove('hidden');
  draw();
  load(true);
}
function closeAnniv() { open = false; sel = null; box.classList.add('hidden'); }

const M = (ms) => { const d = new Date(ms + 9 * 3600e3); return `${d.getUTCMonth() + 1}/${d.getUTCDate()}`; };
const prog = (s, t) => (t.unit ? `${Math.min(s.cur, s.goal)}${t.unit}/${s.goal}${t.unit}` : `${Math.min(s.cur, s.goal)}/${s.goal}`);

// 지금 모집 중인 빠른 매치가 내가 못 찍은 칸에 맞나 → 띠 (6-1)
function qmHint(st) {
  if (!QM_ON || !stampOpen()) return null;
  for (const s of st) {
    const t = TXT[s.id];
    if (s.done || !t.qm) continue;
    const f = qmFor(t.qm);
    if (f.rec) return { sid: s.id, rec: f.rec };
  }
  return null;
}

function draw() {
  if (!open) return;
  const d = data(), st = stampsOf(d), n = countOf(d), got = gotOf(d);
  const guest = !account.loggedIn, hint = guest ? null : qmHint(st);
  const sub = stampOpen()
    ? `${M(ANNIV_START)} ~ ${M(ANNIV_END - 1)} · 순서는 상관없어요 · 하루에 몰아서 해도 돼요`
    : `도장 찍기는 끝났어요 · 보상은 ${M(ANNIV_CLAIM_END - 1)}까지 받을 수 있어요`;
  let h = `<div class="an-win"><div class="an-hd"><div><h2>${QUIET() ? '' : '🎂 '}오픈 한 달 기념 도장판</h2><div class="an-sub">${sub}</div></div>`
    + `<div class="an-cnt">${n} / 16</div><button class="an-x" type="button" data-a="x" aria-label="닫기">✕</button></div>`;
  if (guest) h += '<div class="an-note">🔑 로그인하면 도장을 모으고 보상을 받을 수 있어요</div>';
  else if (!d) h += '<div class="an-note">불러오는 중…</div>';
  if (hint) {
    const t = TXT[hint.sid], r = hint.rec;
    h += `<div class="an-qbar"><span>⚡ 지금 <b>${esc(r.nick)}</b>님이 ${r.t} 모집 중 (${r.n}/${r.max}) · ${t.ic} '${t.name}' 칸을 찍을 기회!</span><button type="button" data-a="qbar" data-sid="${hint.sid}">참가하기</button></div>`;
  }
  h += '<div class="an-paper">';
  ROWS.forEach(([k, name], ri) => {
    h += `<div class="an-row"><div class="an-rl"><span class="an-tag t-${k}">${name}</span></div>`;
    for (const s of st.slice(ri * 4, ri * 4 + 4)) {
      const t = TXT[s.id];
      h += `<button type="button" class="an-cell${s.done ? ' on' : ''}${s.done && fresh.has(s.id) ? ' fresh' : ''}${sel === s.id ? ' sel' : ''}${hint?.sid === s.id ? ' qmhit' : ''}" data-sid="${s.id}"><div class="ic">${t.ic}</div><div class="lb">${t.name}</div>`
        + (!s.done && s.goal > 1 && d ? `<div class="pg">${prog(s, t)}</div>` : '')
        + (s.done ? '<div class="st">참<br>잘했어요</div>' : '') + '</button>';
    }
    h += '</div>';
  });
  h += '</div><div class="an-track">';
  ANNIV_TIERS.forEach((t, i) => {
    const tier = i + 1, has = got.has(tier), ok = n >= t.need, prevOk = i === 0 || n >= ANNIV_TIERS[i - 1].need;
    const cls = has ? 'got' : ok ? 'can' : prevOk ? 'next' : '';
    if (i) h += `<div class="an-bar"><b style="width:${Math.max(0, Math.min(1, (n - ANNIV_TIERS[i - 1].need) / (t.need - ANNIV_TIERS[i - 1].need))) * 100}%"></b></div>`;
    h += `<div class="an-node ${cls}"><div class="b">${has ? '✅' : cls ? '🎁' : '🔒'}</div><div class="n">${t.need}칸</div><div class="r">🪙 ${t.coins.toLocaleString()}<span class="sep"> · </span><span class="fr">무료 뽑기 ${t.free}회</span></div>`
      + (has ? '<div class="done">받았어요 ✓</div>' : ok && !guest ? `<button type="button" class="btn" data-a="claim" data-t="${tier}">받기</button>` : prevOk ? `<div class="left">${t.need - n}칸 남음</div>` : '')
      + '</div>';
  });
  h += `</div><div class="an-foot">칸을 누르면 하는 방법과 바로 가기가 나와요 · 김제빵 랠리·응원·네컷·사람과 랠리 칸은 도장판이 나온 뒤에 한 것부터 세요</div>`;
  h += popHtml(st, d) + '</div>';
  box.innerHTML = quiet(h);
  placePop();
}

// 칸 말풍선
function popHtml(st, d) {
  if (!sel) return '';
  const s = st.find((x) => x.id === sel), t = TXT[sel];
  let h = `<div class="an-pop"><b>${t.ic} ${t.name}</b><br>${t.desc}`;
  if (s.done) h += '<br><span class="ok">✔ 도장 찍었어요!</span>';
  else if (d && s.goal > 1) h += `<br>지금 <span class="pr">${prog(s, t)}</span>`;
  if (!s.done && stampOpen()) h += goHtml(t);
  return h + '</div>';
}
function goHtml(t) {
  if (!t.qm) return `<br><button type="button" class="go" data-a="go">${t.gotxt} ›</button>`;
  const pp = t.qm[0] !== 'bf';
  if (!QM_ON || (IS_MOBILE && t.qm[0] === 'double')) { // 휴대폰 복식·옛 모양: 탁구 = 탁구대로 · 대어잡이 = 배로 가기
    return pp ? '<br><button type="button" class="go" data-a="mob">탁구대에 서기 ›</button>'
      : '<br><button type="button" class="go" data-a="boat">🐋 대어잡이 배로 가기 ›</button>';
  }
  const f = qmFor(t.qm);
  if (f.mine) return `<br><button type="button" class="go qm" data-a="qm">⚡ ${f.mine.t} 모집 중 (${f.mine.n}/${f.mine.max}) · 판 보기</button>`;
  if (f.joined) return `<br><button type="button" class="go qm" data-a="qm">⚡ ${esc(f.joined.nick)}님 모집에 참가했어요 (${f.joined.n}/${f.joined.max})</button>`;
  if (f.rec) return `<br><button type="button" class="go qm" data-a="qm">⚡ ${esc(f.rec.nick)}님 모집에 참가 (${f.rec.n}/${f.rec.max})</button>`;
  return `<br><button type="button" class="go qm" data-a="qm">⚡ 빠른 매치 · ${f.kindName} 모집</button>`
    + (t.qm.length > 1 && !IS_MOBILE ? '<div class="an-or">탁구 복식 모집에 참가해도 돼요</div>' : '');
}
// 말풍선 자리: 고른 칸 아래(넘치면 위), 창 안에서
function placePop() {
  const pop = box.querySelector('.an-pop'), cell = sel && box.querySelector(`.an-cell[data-sid="${sel}"]`), win = box.querySelector('.an-win');
  if (!pop || !cell) return;
  const z = win.getBoundingClientRect().width / win.offsetWidth || 1;
  const w = win.getBoundingClientRect(), c = cell.getBoundingClientRect();
  const cx = (c.left - w.left) / z + win.scrollLeft, cy = (c.top - w.top) / z + win.scrollTop, ch = c.height / z, cw = c.width / z;
  const pw = pop.offsetWidth, ph = pop.offsetHeight;
  const left = Math.max(8, Math.min(win.scrollWidth - pw - 8, cx + cw / 2 - 40));
  const below = cy + ch + 10;
  const up = below + ph > win.scrollHeight - 4;
  pop.classList.toggle('up', up);
  pop.style.left = `${left}px`;
  pop.style.top = `${up ? cy - ph - 10 : below}px`;
  pop.style.setProperty('--ax', `${Math.max(12, Math.min(pw - 28, cx + cw / 2 - left - 8))}px`);
}

function go(sid) {
  const t = TXT[sid];
  if (t.qm) {
    if (!QM_ON || (IS_MOBILE && t.qm[0] === 'double')) { if (t.qm[0] === 'bf') { closeAnniv(); plazaApi.spot?.('bfboat'); } else { closeAnniv(); hud.toast('광장 탁구대 자리를 눌러 서 보세요', 2400); } return; }
    const why = qmGo(t.qm);
    if (why) { say(why); return; }
    closeAnniv();
    return;
  }
  closeAnniv();
  t.fn();
}

async function claim(tier) {
  if (busy) return;
  busy = true;
  const r = await annivClaim(tier);
  busy = false;
  if (r?.status === 'ok' && r.claimed) {
    playUI('coin');
    hud.toast(`🎁 ${ANNIV_TIERS[tier - 1].need}칸 보상! 🪙 +${r.claimed.coins} · 무료 뽑기 +${r.claimed.free}회`, 3200);
    if (account.shop) account.shop.free = (account.shop.free || 0) + (+r.claimed.free || 0);
    renderMe(); renderFreeGacha();
  } else {
    const msg = { not_enough: '아직 칸이 모자라요', already: '이미 받은 보상이에요', ended: '보상 받는 기간이 끝났어요' }[r?.status] || '잠시 뒤에 다시 눌러 주세요';
    say(msg);
    load(true);
  }
  renderAnniv(); draw();
}

box.addEventListener('pointerdown', (e) => { if (e.target === box) closeAnniv(); });
box.addEventListener('click', (e) => {
  const b = e.target.closest('[data-a], .an-cell');
  if (!b) { if (sel && !e.target.closest('.an-pop')) { sel = null; draw(); } return; }
  const a = b.dataset.a;
  if (b.classList.contains('an-cell')) { playUI('click'); sel = sel === b.dataset.sid ? null : b.dataset.sid; draw(); return; }
  playUI('click');
  if (a === 'x') closeAnniv();
  else if (a === 'claim') claim(+b.dataset.t);
  else if (a === 'qbar') go(b.dataset.sid);
  else if (a === 'go' || a === 'qm' || a === 'mob' || a === 'boat') go(sel);
});
addEventListener('keydown', (e) => { if (open && e.key === 'Escape') closeAnniv(); });
// 빠른 매치 모집이 바뀌면 띠·말풍선 글자도 (창이 열려 있을 때만, 1초마다 — 같으면 안 바꿈)
let lastKey = '';
setInterval(() => {
  if (!open) return;
  const st = stampsOf(data()), hint = account.loggedIn ? qmHint(st) : null;
  const t = sel && TXT[sel], f = t?.qm && QM_ON ? qmFor(t.qm) : null;
  const key = JSON.stringify([hint, f]);
  if (key !== lastKey) { lastKey = key; draw(); }
}, 1000);
// ── 3단계 '쾅!' 도장 알림 (화면 위 가운데: 빨간 도장 + 'N/16' + 다음 보상까지 몇 칸) ──
const bang = Object.assign(document.createElement('div'), { id: 'anniv-bang', className: 'hidden' });
document.body.appendChild(bang);
const fresh = new Set(); // 방금 찍힌 칸 (창이 열려 있으면 그 칸 도장도 '쾅' 하고 찍힘)
let bangT = 0, bangOutT = 0;
export function stampBang(ids, n = countOf(data()), got = gotOf(data())) {
  if (!ids.length) return;
  const names = ids.map((id) => `${TXT[id]?.ic || ''} ${TXT[id]?.name || id}`).join(' · ');
  const can = ANNIV_TIERS.find((t, i) => n >= t.need && !got.has(i + 1));
  const next = ANNIV_TIERS.find((t) => t.need > n);
  const nx = can ? `<span class="nx go">🎁 ${can.need}칸 보상을 받을 수 있어요! 도장판에서 받기</span>`
    : next ? `<span class="nx">🎁 ${next.need}칸 보상까지 ${next.need - n}칸</span>` : '<span class="nx">🎉 16칸을 다 모았어요!</span>';
  const ink = [[-30, -22], [34, -18], [-26, 30], [30, 28], [0, -36], [-38, 4]]
    .map(([x, y], i) => `<i style="left:${30 + (i % 3)}px;top:${29 + (i % 2) * 2}px;--dx:${x}px;--dy:${y}px"></i>`).join('');
  bang.innerHTML = quiet(`<div class="ab-st">참<br>잘했어요${ink}</div><div class="ab-tx"><b><em>쾅!</em> 도장 찍었어요 · ${n}/16</b><span>${esc(names)}</span>${nx}</div>`);
  bang.classList.remove('hidden', 'out', 'shake');
  void bang.offsetWidth; // 다시 찍힐 때도 처음부터
  playUI('stamp');
  clearTimeout(bangT); clearTimeout(bangOutT);
  bangT = setTimeout(() => { // 도장이 종이에 닿는 순간 살짝 흔들림 (흔들림이 끝나도 그 자리 그대로)
    bang.classList.add('shake');
    bangT = setTimeout(() => { bang.classList.add('out'); bangOutT = setTimeout(() => bang.classList.add('hidden'), 360); }, 3700);
  }, 430);
}
// 새 도장·보상 (account.js 'anniv' 이벤트) → 줄·창 다시 그림 + '쾅!'
addEventListener('anniv', (e) => {
  const nw = (e.detail?.new || []).filter((id) => TXT[id]);
  for (const id of nw) { fresh.add(id); setTimeout(() => fresh.delete(id), 1500); }
  renderAnniv(); draw();
  const d = e.detail || {};
  stampBang(nw, +d.count || 0, gotOf(d)); // 숫자는 방금 받은 서버 답에서 (창·줄이 아직 안 그려졌어도 맞게)
});

// ── 4단계 첫 접속 안내 창 (오픈 한 달 감사 인사 + 도장판 소개) ──
//  로그인한 사람에게 도장 기간(12/16~12/25) 안에 이 브라우저에서 한 번 · 광장이 보이고 업데이트 창·❄️ 대단장 창·치는 방법 창이 다 닫힌 뒤
//  · 서버 준비 전(SQL 128 실행 전)이면 안 띄움 · '봤다'는 창을 닫을 때 적음(열자마자 튕기면 다음에 다시)
const INTRO_KEY = 'smash-anniv-intro';
const intro = Object.assign(document.createElement('div'), { id: 'anniv-intro', className: 'hidden' });
document.body.appendChild(intro);
const D = (ms) => { const d = new Date(ms + 9 * 3600e3); return `${d.getUTCMonth() + 1}/${d.getUTCDate()}(${'일월화수목금토'[d.getUTCDay()]})`; };
export function openIntro() {
  intro.innerHTML = quiet(`<div class="ai-win" role="dialog" aria-label="오픈 한 달 기념 도장판 안내"><div class="ai-top"><div class="ai-st">참<br>잘했어요</div><div class="ai-cake">🎂</div>`
    + `<h2>오픈 한 달, 고마워요!</h2><p>11월 16일 문을 연 '준비하시고, 스매시!'가 벌써 한 달이 됐어요.<br>쉬는 시간마다 함께 놀아 줘서 정말 고마워요 🙇</p></div>`
    + `<div class="ai-body"><b class="h">그래서 준비했어요 — 한 달 기념 도장판</b>`
    + `${D(ANNIV_START)} ~ ${D(ANNIV_END - 1)} 열흘 동안 광장 곳곳의 놀거리 <b>16칸</b>을 해 보고 도장을 모아요. 김제빵 랠리, 고양이 밥 주기, 2대2, 대어잡이… 안 해 본 것도 이번 기회에!`
    + `<div class="ai-tiers">${ANNIV_TIERS.map((t) => `<div><b>${t.need}칸</b>🪙 ${t.coins.toLocaleString()}<br>무료 뽑기 ${t.free}회</div>`).join('')}</div>`
    + `<div class="ai-note">순서는 상관없고 하루에 몰아서 해도 돼요 · 오늘의 미션과 같은 일을 하면 같이 찍혀요 · 보상은 ${D(ANNIV_CLAIM_END - 1)}까지 받을 수 있어요 · 언제든 오늘의 미션 카드 아래 🎂 줄을 눌러 다시 볼 수 있어요</div>`
    + `<div class="ai-btns"><button type="button" class="ai-later" data-i="later">나중에 볼게요</button><button type="button" class="ai-go" data-i="go">${QUIET() ? '' : '🎂 '}도장판 보기</button></div></div></div>`);
  intro.classList.remove('hidden');
  playUI('stamp');
}
function closeIntro() {
  if (intro.classList.contains('hidden')) return;
  intro.classList.add('hidden');
  try { localStorage.setItem(INTRO_KEY, '1'); } catch { /* 무시 */ }
}
intro.addEventListener('click', (e) => {
  const b = e.target.closest('[data-i]');
  if (!b && e.target !== intro) return;
  playUI('click');
  closeIntro();
  if (b?.dataset.i === 'go') openAnniv();
});
addEventListener('keydown', (e) => { if (e.key === 'Escape' && !intro.classList.contains('hidden')) closeIntro(); });
let introDone = false, introAt = 0;
const shown = (id) => { const el = $(id); return !!el && !el.classList.contains('hidden'); };
function introTick() {
  if (introDone) return;
  if (!account.loggedIn || !annivOn(nowMs()) || !data()) { introAt = 0; return; }
  try { if (localStorage.getItem(INTRO_KEY)) { introDone = true; return; } } catch { introDone = true; return; }
  const busy = !shown('lobby') || !updAutoIsDone() || shown('updates') || newsOpen() || news3Open() || open
    || document.querySelector('.howto-pop:not(.hidden)') || document.hidden;
  if (busy) { introAt = 0; return; }
  if (!introAt) { introAt = performance.now(); return; }
  if (performance.now() - introAt < 1500) return; // 다른 창이 닫히고 1.5초 조용하면
  introDone = true;
  openIntro();
}
setInterval(introTick, 500);

export const annivDebug = { openAnniv, closeAnniv, load, stampBang, openIntro, closeIntro, get sel() { return sel; }, set sel(v) { sel = v; draw(); }, TXT };
